\set target `cat /app/packages/twenty-server/dist/upgrade-target.json`
WITH finals (scope, name, version, serial) AS (
  SELECT key, value, string_to_array(split_part(value, '_', 1), '.')::int[], substring(value FROM '_(\d+)$')::bigint
  FROM jsonb_each_text(:'target')
), target (starting, final_version) AS (
  SELECT ARRAY[2, 50, 0], max(version) FROM finals
), ledger AS (
  SELECT DISTINCT ON ("workspaceId", name) "workspaceId", name, status, "isInitial", "createdAt",
    string_to_array(split_part(name, '_', 1), '.')::int[] AS version, substring(name FROM '_(\d+)$')::bigint AS serial
  FROM core."upgradeMigration"
  ORDER BY "workspaceId", name, attempt DESC
), instance_cursor AS (
  SELECT 'instance' AS scope, NULL::uuid AS id, name, status, version, serial, false AS initial FROM ledger
  WHERE "workspaceId" IS NULL AND NOT "isInitial"
  ORDER BY "createdAt" DESC LIMIT 1
), provisioned AS (
  SELECT id FROM core.workspace
  WHERE "activationStatus" IN ('CREATED', 'ACTIVE', 'SUSPENDED') AND "deletedAt" IS NULL
), workspace_cursors AS (
  SELECT DISTINCT ON (provisioned.id) 'workspace' AS scope, provisioned.id, ledger.name, ledger.status, ledger.version,
    ledger.serial, ledger."isInitial" AS initial
  FROM provisioned LEFT JOIN ledger ON ledger."workspaceId" = provisioned.id
  ORDER BY provisioned.id, ledger."createdAt" DESC NULLS LAST
), at_or_past AS (
  SELECT cursor.scope, cursor.status = 'completed' AND (cursor.name = finals.name
    OR ((cursor.version, cursor.serial) > (finals.version, finals.serial) AND (cursor.initial OR EXISTS (
      SELECT 1 FROM ledger WHERE "workspaceId" IS NOT DISTINCT FROM cursor.id AND name = finals.name AND status = 'completed'))))
    AS reached
  FROM (SELECT * FROM instance_cursor UNION ALL SELECT * FROM workspace_cursors) AS cursor JOIN finals USING (scope)
), usage_columns AS (
  SELECT column_name FROM information_schema.columns
  WHERE table_schema = 'core' AND table_name = 'usageLimit'
), facts AS (
  SELECT
    -- Twenty 2.47 drops the `meter` column its 2.38 reshape added.
    EXISTS (SELECT 1 FROM ledger WHERE "workspaceId" IS NULL AND status = 'completed'
      AND name = '2.38.0_ReshapeUsageLimitPeriodFastInstanceCommand_1788367160891')
    AND (SELECT count(*) FROM usage_columns WHERE column_name IN ('periodCount', 'periodUnit')) = 2
    AND NOT EXISTS (SELECT 1 FROM usage_columns WHERE column_name IN ('windowSeconds', 'limitValueType'))
      AS reshaped,
    EXISTS (SELECT 1 FROM at_or_past WHERE scope = 'instance')
    AND NOT EXISTS (SELECT 1 FROM at_or_past WHERE reached IS NOT TRUE)
      AS finished,
    NOT EXISTS (SELECT 1 FROM ledger WHERE status = 'failed'
      AND ("workspaceId" IS NULL OR "workspaceId" IN (SELECT id FROM provisioned)))
      AS no_unresolved_failures,
    -- Twenty before 2.49 has no scope columns; jsonb reads them as null.
    NOT EXISTS (SELECT 1 FROM core."connectedAccount" app_connection
      JOIN core."connectionProvider" app_provider ON app_provider.id = app_connection."connectionProviderId"
      WHERE to_jsonb(app_connection) ->> 'scope' IS DISTINCT FROM to_jsonb(app_provider) ->> 'scope')
      AS connections_kept,
    EXISTS (SELECT 1 FROM instance_cursor, target WHERE version BETWEEN starting AND final_version)
    AND NOT EXISTS (SELECT 1 FROM workspace_cursors, target WHERE version IS NULL
      OR NOT version BETWEEN starting AND final_version)
      AS upgrading
)
SELECT CASE
  WHEN reshaped AND finished AND no_unresolved_failures THEN 'current'
  WHEN reshaped AND upgrading AND connections_kept AND EXISTS (SELECT 1 FROM provisioned) THEN 'upgrade'
  ELSE 'unsupported'
END FROM facts;

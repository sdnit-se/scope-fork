CREATE TABLE IF NOT EXISTS scope.inbox_state (
  workspace_id uuid NOT NULL,
  member_id uuid NOT NULL,
  item_key text NOT NULL,
  read_at timestamptz,
  snoozed_until timestamptz,
  dismissed_at timestamptz,
  dismissed_fingerprint text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, member_id, item_key)
);

ALTER TABLE scope.inbox_state OWNER TO scope_owner;

DO $$ BEGIN
  EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON scope.inbox_state TO %s',
    (SELECT relowner::regrole FROM pg_class WHERE oid = 'person'::regclass));
END $$;

import { type WorkspaceManyOrAllFlatEntityMapsCacheService } from 'src/engine/metadata-modules/flat-entity/services/workspace-many-or-all-flat-entity-maps-cache.service';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type PermissionsService } from 'src/engine/metadata-modules/permissions/permissions.service';
import { validateOperationIsPermittedOrThrow } from 'src/engine/twenty-orm/repository/permissions.utils';
import { getColumnNameToFieldMetadataIdMap } from 'src/engine/twenty-orm/utils/get-column-name-to-field-metadata-id.util';
import { getWorkspaceSchemaName } from 'src/engine/workspace-datasource/utils/get-workspace-schema-name.util';
import { type MailboxOwner } from './mail-sorting.store';

const KINDS = [
  'colleague',
  'customer',
  'candidate',
  'partner',
  'customer',
  'prospect',
  'contact',
];
export type SenderFacts = Record<string, { sender: string }>;
type Query = (sql: string) => Promise<{ address: string; rank: number }[]>;
type Read = (entity: string, ...columns: string[]) => boolean;
const kept = new Map<
  string,
  { timer: NodeJS.Timeout; facts: Promise<SenderFacts> }
>();

export const senderQuery = async (
  owner: MailboxOwner,
  permissions: PermissionsService,
  metadata: WorkspaceManyOrAllFlatEntityMapsCacheService,
) => {
  const { objectsPermissions } =
    await permissions.getUserWorkspacePermissions(owner);
  const {
    flatObjectMetadataMaps,
    flatFieldMetadataMapsOrm: flatFieldMetadataMaps,
  } = await metadata.getOrRecomputeManyOrAllFlatEntityMaps({
    workspaceId: owner.workspaceId,
    flatMapsKeys: ['flatObjectMetadataMaps', 'flatFieldMetadataMapsOrm'],
  });
  const read: Read = (entityName, ...columns) => {
    const object = Object.values(
      flatObjectMetadataMaps.byUniversalIdentifier,
    ).find((item) => item?.nameSingular === entityName && item.isActive);
    if (!object) return false;
    const selectedColumns = ['deletedAt', ...columns];
    try {
      const fields = getColumnNameToFieldMetadataIdMap(
        object,
        flatFieldMetadataMaps,
      );
      for (const column of selectedColumns) {
        const field = findFlatEntityByIdInFlatEntityMaps({
          flatEntityMaps: flatFieldMetadataMaps,
          flatEntityId: fields[column],
        });
        if (!field?.isActive) return false;
      }
      validateOperationIsPermittedOrThrow({
        entityName,
        objectsPermissions,
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
        objectIdByNameSingular: { [entityName]: object.id },
        operationType: 'select',
        selectedColumns,
        updatedColumns: [],
      });
      return true;
    } catch {
      return false;
    }
  };
  return sql(`"${getWorkspaceSchemaName(owner.workspaceId)}"`, read);
};

const sql = (schema: string, read: Read) => {
  const sources: string[] = [];
  if (read('workspaceMember', 'userEmail'))
    sources.push(
      `SELECT "userEmail" AS address, 1 AS rank FROM ${schema}."workspaceMember" WHERE "deletedAt" IS NULL AND "userEmail" <> ''`,
    );
  if (read('person', 'emailsPrimaryEmail', 'emailsAdditionalEmails')) {
    const person = (field: string) => read('person', field);
    const cases: string[] = [];
    const when = (rank: number, condition: string) =>
      cases.push(`WHEN ${condition} THEN ${rank}`);
    const types = person('contactTypes');
    if (types) when(2, `'CUSTOMER' = ANY(p."contactTypes")`);
    if (types) when(3, `'RECRUITMENT' = ANY(p."contactTypes")`);
    if (person('candidateStatus')) when(3, 'p."candidateStatus" IS NOT NULL');
    if (person('isSubcontractor')) when(3, 'p."isSubcontractor" IS TRUE');
    const id = person('id');
    if (id && read('jobApplication', 'personId'))
      when(
        3,
        `EXISTS (SELECT FROM ${schema}."_jobApplication" a WHERE a."personId"=p.id AND a."deletedAt" IS NULL)`,
      );
    if (types) when(4, `'CONSULTANT_BROKER' = ANY(p."contactTypes")`);
    const company = person('companyId');
    const relationship =
      company && read('company', 'id', 'customerRelationship');
    const deal = (field: string) =>
      read('opportunity', 'salesStage', 'engagementType', field);
    const byCompany = company && deal('companyId');
    const byPerson = id && deal('pointOfContactId');
    const exists = (link: string, stage: string) => `EXISTS (
      SELECT FROM ${schema}.opportunity o WHERE ${link} AND o."deletedAt" IS NULL
      AND o."engagementType" IS DISTINCT FROM 'RECRUITMENT' AND o."salesStage" ${stage})`;
    const sameCompany = 'o."companyId" = p."companyId"';
    const open = "NOT IN ('CLOSED_WON','CLOSED_LOST')";
    if (relationship)
      when(5, `c."customerRelationship" IN ('CURRENT','FORMER')`);
    if (byCompany) when(5, exists(sameCompany, "= 'CLOSED_WON'"));
    if (relationship) when(6, `c."customerRelationship" = 'DESIRED'`);
    if (byCompany) when(6, exists(sameCompany, open));
    if (byPerson) when(6, exists('o."pointOfContactId" = p.id', open));
    const rank = cases.length ? `CASE ${cases.join(' ')} ELSE 7 END` : '7';
    const join = relationship
      ? `LEFT JOIN ${schema}.company c ON c.id=p."companyId" AND c."deletedAt" IS NULL`
      : '';
    sources.push(`SELECT a.address, ${rank} AS rank FROM ${schema}.person p ${join}
      CROSS JOIN LATERAL (
        SELECT p."emailsPrimaryEmail" AS address UNION ALL
        SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(p."emailsAdditionalEmails")='array'
          THEN p."emailsAdditionalEmails" ELSE '[]'::jsonb END)
      ) a WHERE p."deletedAt" IS NULL AND a.address <> ''`);
  }
  return sources.join(' UNION ALL ');
};

export const senderFacts = async (
  query: Query,
  statement: string,
  fresh: boolean,
): Promise<SenderFacts> => {
  if (!statement) return {};
  const recent = kept.get(statement);
  if (recent && !fresh) return recent.facts;
  if (recent) clearTimeout(recent.timer);
  const facts = query(statement).then((rows) => {
    const ranks = new Map<string, number>();
    for (const { address, rank } of rows) {
      const key = address.toLowerCase();
      if (KINDS[rank - 1] && rank < (ranks.get(key) ?? Infinity))
        ranks.set(key, rank);
    }
    return Object.fromEntries(
      [...ranks].map(([key, rank]) => [key, { sender: KINDS[rank - 1] }]),
    );
  });
  const timer = setTimeout(() => kept.delete(statement), 300000);
  timer.unref();
  kept.set(statement, { timer, facts });
  facts.catch(() => {
    if (kept.get(statement)?.facts !== facts) return;
    clearTimeout(timer);
    kept.delete(statement);
  });
  return facts;
};

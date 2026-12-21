import { randomUUID } from 'node:crypto';
import {
  FieldMetadataType,
  MetadataReadability,
  MetadataWritability,
  ObjectOpenRecordIn,
  ObjectSharingReach,
  RelationType,
  websiteSubmissionsPage,
  type ObjectsPermissions,
  type WebsiteIntakeItem,
} from 'twenty-shared/types';
import { v5 } from 'uuid';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { WorkspaceRepository } from 'src/engine/twenty-orm/repository/workspace-repository';
import { buildColumnResultAlias } from 'src/engine/twenty-orm/sql/utils/build-column-result-alias.util';
import {
  type ORMWorkspaceContext,
  withWorkspaceContext,
} from 'src/engine/twenty-orm/storage/orm-workspace-context.storage';
import { buildWorkspaceTableShape } from 'src/engine/twenty-orm/table-shape/utils/build-workspace-table-shape.util';
import { type WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { TWENTY_STANDARD_APPLICATION } from 'src/engine/workspace-manager/twenty-standard-application/constants/twenty-standard-applications';
import {
  applicationSignals,
  dealSignals,
  formSignals,
  taskSignals,
} from '../inbox/inbox-signals';
import { SubmissionCrm } from './submission-crm';

const workspaceId = '20202020-1c25-4d02-bf25-6aeccf7ea419';
const memberId = randomUUID();
const personId = randomUUID();
const companyId = randomUUID();
const formId = randomUUID();
const submissionId = randomUUID();
const taskId = v5('task', submissionId);
const standaloneTaskId = randomUUID();
const taskTargetId = randomUUID();
const dealId = randomUUID();
const recruitingJobId = randomUUID();
const activeAppId = randomUUID();
const lostAppId = randomUUID();

type FieldSpec = {
  name: string;
  type: FieldMetadataType;
  target?: string;
  morphId?: string;
  isHead?: boolean;
};

const OBJECT_SPECS: Record<string, FieldSpec[]> = {
  workspaceMember: [
    { name: 'id', type: FieldMetadataType.UUID },
    { name: 'deletedAt', type: FieldMetadataType.DATE_TIME },
    { name: 'name', type: FieldMetadataType.FULL_NAME },
    { name: 'userEmail', type: FieldMetadataType.TEXT },
    { name: 'avatarUrl', type: FieldMetadataType.TEXT },
  ],
  person: [
    { name: 'id', type: FieldMetadataType.UUID },
    { name: 'deletedAt', type: FieldMetadataType.DATE_TIME },
    { name: 'name', type: FieldMetadataType.FULL_NAME },
    { name: 'emails', type: FieldMetadataType.EMAILS },
    { name: 'company', type: FieldMetadataType.RELATION, target: 'company' },
    { name: 'contactTypes', type: FieldMetadataType.MULTI_SELECT },
  ],
  company: [
    { name: 'id', type: FieldMetadataType.UUID },
    { name: 'deletedAt', type: FieldMetadataType.DATE_TIME },
    { name: 'name', type: FieldMetadataType.TEXT },
  ],
  opportunity: [
    { name: 'id', type: FieldMetadataType.UUID },
    { name: 'deletedAt', type: FieldMetadataType.DATE_TIME },
    { name: 'name', type: FieldMetadataType.TEXT },
    { name: 'stage', type: FieldMetadataType.SELECT },
    { name: 'salesStage', type: FieldMetadataType.SELECT },
    { name: 'engagementType', type: FieldMetadataType.SELECT },
    { name: 'closeDate', type: FieldMetadataType.DATE_TIME },
    { name: 'amount', type: FieldMetadataType.CURRENCY },
    { name: 'company', type: FieldMetadataType.RELATION, target: 'company' },
    {
      name: 'owner',
      type: FieldMetadataType.RELATION,
      target: 'workspaceMember',
    },
    {
      name: 'pointOfContact',
      type: FieldMetadataType.RELATION,
      target: 'person',
    },
  ],
  task: [
    { name: 'id', type: FieldMetadataType.UUID },
    { name: 'deletedAt', type: FieldMetadataType.DATE_TIME },
    { name: 'title', type: FieldMetadataType.TEXT },
    { name: 'status', type: FieldMetadataType.SELECT },
    { name: 'dueAt', type: FieldMetadataType.DATE_TIME },
    { name: 'createdAt', type: FieldMetadataType.DATE_TIME },
    { name: 'updatedAt', type: FieldMetadataType.DATE_TIME },
    {
      name: 'assignee',
      type: FieldMetadataType.RELATION,
      target: 'workspaceMember',
    },
  ],
  taskTarget: [
    { name: 'id', type: FieldMetadataType.UUID },
    { name: 'deletedAt', type: FieldMetadataType.DATE_TIME },
    { name: 'task', type: FieldMetadataType.RELATION, target: 'task' },
    {
      name: 'target',
      type: FieldMetadataType.MORPH_RELATION,
      morphId: 'taskTarget-morph',
      isHead: true,
    },
    {
      name: 'targetPerson',
      type: FieldMetadataType.MORPH_RELATION,
      target: 'person',
      morphId: 'taskTarget-morph',
    },
    {
      name: 'targetCompany',
      type: FieldMetadataType.MORPH_RELATION,
      target: 'company',
      morphId: 'taskTarget-morph',
    },
  ],
  websiteForm: [
    { name: 'id', type: FieldMetadataType.UUID },
    { name: 'deletedAt', type: FieldMetadataType.DATE_TIME },
    { name: 'name', type: FieldMetadataType.TEXT },
    { name: 'sourceFormId', type: FieldMetadataType.TEXT },
    { name: 'kind', type: FieldMetadataType.SELECT },
    { name: 'definitionSource', type: FieldMetadataType.SELECT },
    { name: 'status', type: FieldMetadataType.SELECT },
    {
      name: 'followUpOwner',
      type: FieldMetadataType.RELATION,
      target: 'workspaceMember',
    },
  ],
  recruitingJob: [
    { name: 'id', type: FieldMetadataType.UUID },
    { name: 'deletedAt', type: FieldMetadataType.DATE_TIME },
    { name: 'name', type: FieldMetadataType.TEXT },
  ],
  jobApplication: [
    { name: 'id', type: FieldMetadataType.UUID },
    { name: 'deletedAt', type: FieldMetadataType.DATE_TIME },
    { name: 'name', type: FieldMetadataType.TEXT },
    { name: 'stage', type: FieldMetadataType.SELECT },
    { name: 'nextReviewAt', type: FieldMetadataType.DATE_TIME },
    { name: 'createdAt', type: FieldMetadataType.DATE_TIME },
    {
      name: 'owner',
      type: FieldMetadataType.RELATION,
      target: 'workspaceMember',
    },
    {
      name: 'recruitingJob',
      type: FieldMetadataType.RELATION,
      target: 'recruitingJob',
    },
  ],
};

const buildHarness = ({
  rowsByObject,
  restricted = {},
  omitFields = {},
}: {
  rowsByObject: Record<string, Record<string, unknown>[]>;
  restricted?: Record<string, string[]>;
  omitFields?: Record<string, string[]>;
}) => {
  const objectIdByNameSingular: Record<string, string> = {};
  const flatObjects: FlatObjectMetadata[] = [];
  const flatFields: OrmFlatFieldMetadata[] = [];

  for (const objectName of Object.keys(OBJECT_SPECS)) {
    objectIdByNameSingular[objectName] = `obj-${objectName}`;
  }

  for (const [objectName, specs] of Object.entries(OBJECT_SPECS)) {
    const objectId = objectIdByNameSingular[objectName];
    const omitted = new Set(omitFields[objectName] ?? []);
    const fieldIds: string[] = [];

    for (const spec of specs) {
      if (omitted.has(spec.name)) continue;
      const id = `${objectName}.${spec.name}`;
      const universalIdentifier = spec.isHead ? spec.morphId! : id;
      fieldIds.push(id);
      const isRelation =
        spec.type === FieldMetadataType.RELATION ||
        spec.type === FieldMetadataType.MORPH_RELATION;
      flatFields.push({
        id,
        universalIdentifier,
        objectMetadataId: objectId,
        name: spec.name,
        type: spec.type,
        isActive: true,
        isNullable: true,
        ...(spec.morphId ? { morphId: spec.morphId } : {}),
        ...(isRelation
          ? {
              settings: {
                relationType: RelationType.MANY_TO_ONE,
                ...(!spec.isHead ? { joinColumnName: `${spec.name}Id` } : {}),
              },
              relationTargetObjectMetadataId: spec.target
                ? objectIdByNameSingular[spec.target]
                : null,
              relationTargetFieldMetadataId: null,
            }
          : {}),
      } as unknown as OrmFlatFieldMetadata);
    }

    flatObjects.push({
      id: objectId,
      universalIdentifier: objectId,
      workspaceId,
      nameSingular: objectName,
      namePlural: `${objectName}s`,
      labelSingular: objectName,
      labelPlural: `${objectName}s`,
      targetTableName: objectName,
      isActive: true,
      isSystem: false,
      isRemote: false,
      fieldIds,
      fieldUniversalIdentifiers: fieldIds,
      applicationUniversalIdentifier:
        TWENTY_STANDARD_APPLICATION.universalIdentifier,
      writability: MetadataWritability.OPEN,
      readability: MetadataReadability.OPEN,
      readabilityParentFieldUniversalIdentifiers: null,
      disabledObjectPermissionActions: null,
      sharingReach: ObjectSharingReach.WORKSPACE,
      openRecordIn: ObjectOpenRecordIn.USER_CHOICE,
    } as unknown as FlatObjectMetadata);
  }

  const flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata> = {
    byUniversalIdentifier: Object.fromEntries(
      flatObjects.map((obj) => [obj.universalIdentifier, obj]),
    ),
    universalIdentifierById: Object.fromEntries(
      flatObjects.map((obj) => [obj.id, obj.universalIdentifier]),
    ),
    universalIdentifiersByApplicationId: {},
  };
  const flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata> = {
    byUniversalIdentifier: Object.fromEntries(
      flatFields.map((field) => [field.universalIdentifier, field]),
    ),
    universalIdentifierById: Object.fromEntries(
      flatFields.map((field) => [field.id, field.universalIdentifier]),
    ),
    universalIdentifiersByApplicationId: {},
  };

  const objectsPermissions: ObjectsPermissions = Object.fromEntries(
    flatObjects.map((obj) => [
      obj.id,
      {
        canReadObjectRecords: true,
        canUpdateObjectRecords: true,
        canSoftDeleteObjectRecords: true,
        canDestroyObjectRecords: true,
        restrictedFields: Object.fromEntries(
          (restricted[obj.nameSingular] ?? []).map((name) => [
            `${obj.nameSingular}.${name}`,
            { canRead: false, canUpdate: false },
          ]),
        ),
      },
    ]),
  );

  const tableShapes = new Map(
    flatObjects.map((obj) => [
      obj.id,
      buildWorkspaceTableShape({
        workspaceId,
        flatObjectMetadata: obj,
        flatFieldMetadataMaps,
      }),
    ]),
  );
  const objectById = new Map(flatObjects.map((obj) => [obj.id, obj]));
  const executedSql: { object: string; text: string; values: unknown[] }[] = [];

  const repositories = new Map<string, WorkspaceRepository>();
  const getRepo = (objectName: string): WorkspaceRepository => {
    const existing = repositories.get(objectName);
    if (existing) return existing;
    const objectId = objectIdByNameSingular[objectName];
    const flatObjectMetadata = objectById.get(objectId)!;
    const tableShape = tableShapes.get(objectId)!;
    const repo: WorkspaceRepository = new WorkspaceRepository({
      tableShape,
      flatObjectMetadata,
      internalContext: {
        workspaceId,
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
        flatIndexMaps: {
          byUniversalIdentifier: {},
          universalIdentifierById: {},
          universalIdentifiersByApplicationId: {},
        },
        objectIdByNameSingular,
        featureFlagsMap: {} as ORMWorkspaceContext['featureFlagsMap'],
        userWorkspaceRoleMap: {},
        roleIdsWithAllRecordsAccess: [],
        apiKeyRoleMap: {},
        flatApplicationMaps: {
          byId: {},
          idByUniversalIdentifier: {},
        },
        eventEmitterService: { emitDatabaseBatchEvent: jest.fn() },
        coreDataSource: {} as never,
      },
      authContext: {
        type: 'user',
        workspace: { id: workspaceId },
        userWorkspaceId: 'user-workspace-1',
        workspaceMemberId: memberId,
      } as never,
      executor: {
        execute: async ({ text, values }) => {
          executedSql.push({ object: objectName, text, values });
          return (rowsByObject[objectName] ?? []).map((row) =>
            Object.fromEntries(
              Object.entries(row).map(([column, value]) => [
                buildColumnResultAlias(objectName, column),
                value,
              ]),
            ),
          );
        },
      },
      objectRecordsPermissions: objectsPermissions,
      rolePermissionConfig: { unionOf: ['role-1'] } as never,
      shouldBypassPermissionChecks: false,
      shouldSkipEventEmission: true,
      tableShapeByObjectMetadataId: (id) => tableShapes.get(id)!,
      flatObjectMetadataByObjectMetadataId: (id) => objectById.get(id)!,
      getRepositoryForObjectMetadataId: ((id: string) =>
        getRepo(objectById.get(id)!.nameSingular)) as never,
      isTransactional: false,
      runInNewTransaction: async (work) => work(repo),
    });
    repositories.set(objectName, repo);
    return repo;
  };

  const context = {
    authContext: {
      type: 'user',
      workspace: { id: workspaceId },
      userWorkspaceId: 'user-workspace-1',
      workspaceMemberId: memberId,
    },
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
    flatIndexMaps: {
      byUniversalIdentifier: {},
      universalIdentifierById: {},
      universalIdentifiersByApplicationId: {},
    },
    objectIdByNameSingular,
    featureFlagsMap: {},
    permissionsPerRoleId: {},
    roleIdsWithAllRecordsAccess: [],
    userWorkspaceRoleMap: {},
    apiKeyRoleMap: {},
    flatApplicationMaps: {
      byUniversalIdentifier: {},
      universalIdentifierById: {},
    },
  } as unknown as ORMWorkspaceContext;

  const orm = {
    getRepositoryWithContextPermissions: (objectName: string) =>
      getRepo(objectName),
  } as unknown as WorkspaceOrmManager;

  return { context, orm, objectsPermissions, executedSql };
};

const baseSubmission: WebsiteIntakeItem = {
  id: submissionId,
  submissionId: 'contact-1',
  sourceFormId: 'shebang-site:contact',
  formId,
  personId,
  submittedAt: '2026-12-21T09:00:00.000Z',
  receivedAt: '2026-12-21T09:00:00.000Z',
  state: 'processed',
  triageState: 'open',
  reason: null,
  resolution: null,
  outcome: {},
  handledAt: null,
  handledBy: null,
  handledByName: null,
  opportunityId: dealId,
  pageUrl: 'https://shebang.se/kontakt',
  name: 'Ada Lovelace',
  email: 'ada@example.org',
  company: 'Analytical Engines',
  phone: null,
  message: 'Hej!',
  eventName: null,
  newsletterOptIn: false,
  fields: [],
};

describe('SubmissionCrm & inbox signals against real WorkspaceRepository', () => {
  it('expands composite columns in SQL and rehydrates members, people, companies, deals and tasks', async () => {
    const harness = buildHarness({
      rowsByObject: {
        workspaceMember: [
          {
            id: memberId,
            nameFirstName: 'Malin',
            nameLastName: 'Ljungberg',
            userEmail: 'malin@shebang.se',
            avatarUrl: null,
          },
        ],
        websiteForm: [
          {
            id: formId,
            name: 'Kontaktsida',
            sourceFormId: 'shebang-site:contact',
            kind: 'CONTACT_REQUEST',
            definitionSource: 'SITE',
            status: 'ACTIVE',
            followUpOwnerId: memberId,
          },
        ],
        person: [
          {
            id: personId,
            nameFirstName: 'Ada',
            nameLastName: 'Lovelace',
            emailsPrimaryEmail: 'ada@example.org',
            emailsAdditionalEmails: [],
            companyId,
            contactTypes: '{CUSTOMER}',
          },
        ],
        company: [{ id: companyId, name: 'Analytical Engines' }],
        opportunity: [
          {
            id: dealId,
            name: 'Analytical Engines – Kontaktsida',
            pointOfContactId: personId,
            salesStage: 'QUALIFICATION',
          },
        ],
        task: [
          {
            id: taskId,
            status: 'TODO',
            dueAt: '2026-12-22T09:00:00.000Z',
            assigneeId: memberId,
          },
        ],
      },
    });

    const enriched = await withWorkspaceContext(harness.context, () =>
      new SubmissionCrm(
        harness.orm,
        harness.objectsPermissions,
        memberId,
      ).enrich([baseSubmission]),
    );

    const parsed = websiteSubmissionsPage.parse({
      submissions: enriched.submissions,
      nextCursor: null,
      counts: {
        open: 1,
        handled: 0,
        held: 0,
        spam: 0,
        byForm: { 'shebang-site:contact': 1 },
        events: [],
      },
      activeForms: enriched.activeForms,
      canUpdateFormOwner: enriched.canUpdateFormOwner,
      members: enriched.members,
      currentMemberId: enriched.currentMemberId,
    });

    expect(parsed.members).toEqual([
      {
        id: memberId,
        name: 'Malin Ljungberg',
        email: 'malin@shebang.se',
        avatarUrl: null,
      },
    ]);
    expect(parsed.submissions[0].person).toEqual({
      id: personId,
      name: 'Ada Lovelace',
      email: 'ada@example.org',
      companyId,
      companyName: 'Analytical Engines',
      contactTypes: ['CUSTOMER'],
      openOpportunityCount: 1,
    });
    expect(parsed.submissions[0].task?.assigneeName).toBe('Malin Ljungberg');

    const memberSql = harness.executedSql.find(
      (query) => query.object === 'workspaceMember',
    )?.text;
    const personSql = harness.executedSql.find(
      (query) => query.object === 'person',
    )?.text;
    expect(memberSql).toContain('"workspaceMember"."nameFirstName"');
    expect(memberSql).toContain('"workspaceMember"."nameLastName"');
    expect(memberSql).not.toContain('"workspaceMember"."name"');
    expect(personSql).toContain('"person"."nameFirstName"');
    expect(personSql).toContain('"person"."emailsPrimaryEmail"');
    expect(personSql).not.toContain('"person"."name"');
    expect(personSql).not.toContain('"person"."emails"');
  });

  it('omits restricted composite and morph columns before real ORM permission checks', async () => {
    const harness = buildHarness({
      rowsByObject: {
        workspaceMember: [{ id: memberId, userEmail: 'malin@shebang.se' }],
        websiteForm: [
          {
            id: formId,
            sourceFormId: 'shebang-site:contact',
            kind: 'CONTACT_REQUEST',
            definitionSource: 'SITE',
            status: 'ACTIVE',
            followUpOwnerId: memberId,
          },
        ],
        person: [{ id: personId, companyId }],
        company: [{ id: companyId }],
        opportunity: [
          {
            id: dealId,
            name: 'Deal',
            pointOfContactId: personId,
            salesStage: 'QUALIFICATION',
          },
        ],
        task: [
          {
            id: taskId,
            status: 'TODO',
            dueAt: null,
            assigneeId: memberId,
            createdAt: '2026-12-21T08:00:00.000Z',
            updatedAt: '2026-12-21T08:00:00.000Z',
          },
        ],
        taskTarget: [
          {
            id: taskTargetId,
            taskId,
            targetCompanyId: companyId,
          },
        ],
      },
      restricted: {
        workspaceMember: ['name'],
        person: ['name', 'emails'],
        company: ['name'],
        websiteForm: ['name'],
        taskTarget: ['targetPerson'],
      },
    });

    const { enriched, tasks } = await withWorkspaceContext(
      harness.context,
      async () => {
        const crm = new SubmissionCrm(
          harness.orm,
          harness.objectsPermissions,
          memberId,
        );
        return {
          enriched: await crm.enrich([baseSubmission]),
          tasks: await taskSignals(
            crm,
            Date.parse('2026-12-21T12:00:00.000Z'),
            false,
            new Set(),
          ),
        };
      },
    );

    expect(enriched.members[0].name).toBe('malin@shebang.se');
    expect(enriched.submissions[0].person).toMatchObject({
      name: '',
      email: null,
      companyName: null,
    });
    expect(enriched.submissions[0].form?.name).toBe('shebang-site:contact');
    expect(tasks).toHaveLength(1);
    const targetSql = harness.executedSql.find(
      (query) => query.object === 'taskTarget',
    )?.text;
    expect(targetSql).not.toContain('"taskTarget"."targetPersonId"');
    expect(targetSql).toContain('"taskTarget"."targetCompanyId"');
  });

  it('runs all inbox signal queries with production Shebang fields and excludes LOST applications', async () => {
    const now = Date.parse('2026-12-21T12:00:00.000Z');
    const harness = buildHarness({
      rowsByObject: {
        task: [
          {
            id: standaloneTaskId,
            title: 'Follow up customer',
            status: 'TODO',
            dueAt: '2026-12-21T10:00:00.000Z',
            createdAt: '2026-12-20T09:00:00.000Z',
            updatedAt: '2026-12-20T09:00:00.000Z',
            assigneeId: memberId,
          },
        ],
        taskTarget: [
          {
            id: taskTargetId,
            taskId: standaloneTaskId,
            targetPersonId: personId,
            targetCompanyId: null,
          },
        ],
        person: [
          {
            id: personId,
            nameFirstName: 'Ada',
            nameLastName: 'Lovelace',
            companyId,
          },
        ],
        company: [{ id: companyId, name: 'Analytical Engines' }],
        opportunity: [
          {
            id: dealId,
            name: 'Cloud Migration',
            ownerId: memberId,
            closeDate: '2026-12-19T12:00:00.000Z',
            salesStage: 'PROPOSAL',
            companyId,
            engagementType: 'CONSULTING',
          },
        ],
        recruitingJob: [{ id: recruitingJobId, name: 'Senior DevOps' }],
        jobApplication: [
          {
            id: activeAppId,
            name: 'Linus Candidate',
            stage: 'INTERVIEW',
            nextReviewAt: '2026-12-21T10:00:00.000Z',
            createdAt: '2026-12-01T10:00:00.000Z',
            ownerId: memberId,
            recruitingJobId,
          },
          {
            id: lostAppId,
            name: 'Lost Candidate',
            stage: 'LOST',
            nextReviewAt: '2026-12-20T10:00:00.000Z',
            createdAt: '2026-12-01T10:00:00.000Z',
            ownerId: memberId,
            recruitingJobId,
          },
        ],
        websiteForm: [
          {
            id: formId,
            name: 'Kontaktsida',
            sourceFormId: 'shebang-site:contact',
            kind: 'CONTACT_REQUEST',
            definitionSource: 'SITE',
            status: 'ACTIVE',
            followUpOwnerId: memberId,
          },
        ],
        workspaceMember: [
          {
            id: memberId,
            nameFirstName: 'Malin',
            nameLastName: 'Ljungberg',
            userEmail: 'malin@shebang.se',
            avatarUrl: null,
          },
        ],
      },
    });

    const result = await withWorkspaceContext(harness.context, async () => {
      const crm = new SubmissionCrm(
        harness.orm,
        harness.objectsPermissions,
        memberId,
      );
      const enriched = await crm.enrich([baseSubmission]);
      return {
        forms: formSignals(crm, enriched.submissions, now),
        tasks: await taskSignals(crm, now, false, new Set()),
        deals: await dealSignals(crm, now, false),
        applications: await applicationSignals(crm, now, false, new Set()),
      };
    });

    expect(result.forms).toHaveLength(1);
    expect(result.tasks[0]).toMatchObject({
      key: `task:${standaloneTaskId}`,
      subtitle: 'Ada Lovelace · Analytical Engines',
      task: { personName: 'Ada Lovelace', companyName: 'Analytical Engines' },
    });
    expect(result.deals[0]).toMatchObject({
      key: `deal:${dealId}`,
      subtitle: 'Analytical Engines',
    });
    expect(result.applications).toHaveLength(1);
    expect(result.applications[0]).toMatchObject({
      key: `application:${activeAppId}`,
      title: 'Linus Candidate',
      subtitle: 'Senior DevOps',
      urgent: true,
      application: {
        id: activeAppId,
        jobName: 'Senior DevOps',
        nextReviewDate: '2026-12-21T10:00:00.000Z',
      },
    });
  });

  it('skips dealSignals cleanly when opportunity.owner does not exist on the workspace', async () => {
    const harness = buildHarness({
      rowsByObject: { opportunity: [] },
      omitFields: { opportunity: ['owner'] },
    });

    const deals = await withWorkspaceContext(harness.context, () =>
      dealSignals(
        new SubmissionCrm(harness.orm, harness.objectsPermissions, memberId),
        Date.parse('2026-12-21T12:00:00.000Z'),
        false,
      ),
    );

    expect(deals).toEqual([]);
    expect(
      harness.executedSql.some((query) => query.object === 'opportunity'),
    ).toBe(false);
  });
});

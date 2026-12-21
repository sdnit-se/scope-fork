import { ForbiddenException, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  inboxResponseSchema,
  inboxSummarySchema,
  type WebsiteIntakeItem,
} from 'twenty-shared/types';
import { v5 } from 'uuid';
import { CacheLockService } from 'src/engine/core-modules/cache-lock/cache-lock.service';
import { JwtWrapperService } from 'src/engine/core-modules/jwt/services/jwt-wrapper.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { MailSortingStore } from 'src/engine/metadata-modules/connected-account/mail-sorting/mail-sorting.store';
import { PermissionsService } from 'src/engine/metadata-modules/permissions/permissions.service';
import { WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { WebsiteSubmissionsService } from '../website-submissions/website-submissions.service';
import { InboxService } from './inbox.service';
import { InboxController } from './inbox.controller';

jest.mock(
  'src/engine/twenty-orm/storage/orm-workspace-context.storage',
  () => ({ getWorkspaceContext: () => context }),
);
jest.mock(
  'src/engine/core-modules/auth/storage/workspace-auth-context.storage',
  () => ({
    ...jest.requireActual(
      'src/engine/core-modules/auth/storage/workspace-auth-context.storage',
    ),
    getWorkspaceAuthContext: () => context.authContext,
  }),
);

const workspaceId = randomUUID(),
  memberId = randomUUID(),
  userWorkspaceId = randomUUID(),
  other = randomUUID(),
  id = randomUUID(),
  formId = randomUUID();
const path = '/rest/metadata/inbox';
const now = new Date().toISOString();
const past = new Date(Date.now() - 10 * 86400000).toISOString();
const future = new Date(Date.now() + 4 * 86400000).toISOString();
const task = {
  id,
  title: 'Call back',
  status: 'TODO',
  assigneeId: memberId,
  dueAt: past,
  updatedAt: past,
};
const deal = {
  id: randomUUID(),
  name: 'Support',
  ownerId: memberId,
  salesStage: 'QUALIFICATION',
  engagementType: 'CONSULTING',
  closeDate: past,
};
const application = {
  id: randomUUID(),
  name: 'Candidate',
  stage: 'APPLICATION',
  ownerId: memberId,
  createdAt: now,
  message: 'PRIVATE',
};
const form = {
  id: formId,
  name: 'Contact',
  kind: 'CONTACT',
  definitionSource: 'SITE',
  status: 'ACTIVE',
  sourceFormId: 'contact',
  followUpOwnerId: memberId,
};
const submission: WebsiteIntakeItem = {
  id: randomUUID(),
  formId,
  sourceFormId: 'contact',
  submissionId: '1',
  personId: null,
  receivedAt: now,
  submittedAt: now,
  state: 'processed',
  triageState: 'open',
  reason: null,
  resolution: null,
  outcome: {},
  handledAt: null,
  handledBy: null,
  handledByName: null,
  opportunityId: null,
  pageUrl: null,
  name: 'Malin',
  email: null,
  company: null,
  phone: null,
  message: 'Hello',
  eventName: null,
  newsletterOptIn: false,
  fields: [],
};
const linked = { ...task, id: v5('task', submission.id) };
const records: Record<string, object[]> = {
  task: [
    task,
    linked,
    { ...task, id: randomUUID(), assigneeId: other },
    { ...task, id: randomUUID(), status: 'DONE' },
    { ...task, id: randomUUID(), dueAt: future },
  ],
  websiteForm: [form],
  opportunity: [
    deal,
    { ...deal, id: randomUUID(), engagementType: 'RECRUITMENT' },
    { ...deal, id: randomUUID(), salesStage: 'CUSTOMER' },
    { ...deal, id: randomUUID(), ownerId: other },
  ],
  jobApplication: [
    application,
    { ...application, id: randomUUID(), ownerId: other },
    { ...application, id: randomUUID(), stage: 'HIRED' },
  ],
};
const fields: Record<string, string[]> = {
  task: ['title', 'status', 'assignee', 'dueAt'],
  websiteForm: ['followUpOwner', 'kind'],
  opportunity: ['salesStage', 'owner', 'name', 'engagementType'],
  jobApplication: ['stage', 'name', 'nextReviewDate', 'createdAt', 'owner'],
};
const context = {
  authContext: {
    type: 'user',
    workspace: { id: workspaceId },
    workspaceMemberId: memberId,
    userWorkspaceId,
  },
  objectIdByNameSingular: Object.fromEntries(
    Object.keys(records).map((name) => [name, name]),
  ),
  flatFieldMetadataMaps: {
    byUniversalIdentifier: Object.entries(fields).flatMap(
      ([objectMetadataId, names]) =>
        names.map((name) => ({
          id: name,
          name,
          isActive: true,
          objectMetadataId,
        })),
    ),
  },
};
const permissions = () =>
  Object.fromEntries(
    Object.keys(records).map((key) => [
      key,
      {
        canReadObjectRecords: true,
        canUpdateObjectRecords: true,
        restrictedFields: {} as Record<string, { canRead: boolean }>,
      },
    ]),
  );
let objectsPermissions = permissions();
const findOne = jest.fn(),
  update = jest.fn(),
  sql = jest.fn(),
  load = jest.fn(),
  owner = jest.fn();
const read = jest.fn((name: string, select: string[], _where: unknown) =>
  records[name].map((row) =>
    Object.fromEntries(
      Object.entries(row).filter(([field]) => select.includes(field)),
    ),
  ),
);
const intake = jest.fn();
const originalFetch = globalThis.fetch;
const originalUrl = process.env.MARKETING_INTERNAL_URL;
let app: INestApplication;
let api: ReturnType<typeof request>;
beforeAll(async () => {
  jest.useRealTimers();
  const module = await Test.createTestingModule({
    controllers: [InboxController],
    providers: [
      InboxService,
      WebsiteSubmissionsService,
      { provide: getRepositoryToken(UserWorkspaceEntity), useValue: { sql } },
      {
        provide: JwtWrapperService,
        useValue: { extractJwtFromRequest: () => () => 'verified' },
      },
      { provide: MailSortingStore, useValue: { load, owner } },
      { provide: CacheLockService, useValue: {} },
      {
        provide: PermissionsService,
        useValue: {
          getUserWorkspacePermissions: () => ({ objectsPermissions }),
        },
      },
      {
        provide: WorkspaceOrmManager,
        useValue: {
          executeInWorkspaceContext: (work: () => unknown) => work(),
          getRepositoryWithContextPermissions: (name: string) => ({
            find: ({ select, where }: { select: string[]; where: unknown }) =>
              read(name, select, where),
            findOne,
            update,
          }),
        },
      },
    ],
  })
    .useMocker(() => ({}))
    .compile();
  app = module.createNestApplication();
  app.use(
    (
      req: { headers: Record<string, string> },
      _res: unknown,
      next: () => void,
    ) => {
      if (!req.headers.anonymous)
        Object.assign(req, {
          user: { id: 'user' },
          workspaceId,
          workspaceMemberId: memberId,
          userWorkspaceId,
          authProvider: 'password',
          authenticatedAt: new Date(),
          tokenType: req.headers.token ?? 'ACCESS',
        });
      next();
    },
  );
  await app.init();
  api = request(app.getHttpServer());
  globalThis.fetch = intake;
});
beforeEach(() => {
  process.env.MARKETING_INTERNAL_URL = 'http://marketing';
  objectsPermissions = permissions();
  sql.mockResolvedValue([]);
  owner.mockResolvedValue({ workspaceId, userWorkspaceId });
  load.mockResolvedValue({
    account: 'test@example.com',
    failures: 3,
    refreshToken: 'PRIVATE',
  });
  intake.mockResolvedValue({
    ok: true,
    json: async () => ({
      submissions: [submission],
      nextCursor: null,
      counts: { open: 1, held: 0, spam: 0, handled: 0, byForm: {}, events: [] },
    }),
  });
});
afterAll(async () => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.MARKETING_INTERNAL_URL;
  else process.env.MARKETING_INTERNAL_URL = originalUrl;
  await app.close();
});

it('limits the queue to the current member, deduplicates follow-ups and returns metadata only', async () => {
  const { body } = await api.get(path).expect(200);
  const result = inboxResponseSchema.parse(body);
  expect(result.counts).toMatchObject({
    active: 5,
    unread: 5,
    byKind: {
      task: 1,
      website_submission: 1,
      deal: 1,
      application: 1,
      mail_sorting: 1,
    },
  });
  expect(result.items.map((item) => item.key)).toContain('task:' + id);
  expect(JSON.stringify(body)).not.toContain('PRIVATE');
  expect(owner).toHaveBeenCalledWith(workspaceId, userWorkspaceId);
  expect(load).toHaveBeenCalledWith({ workspaceId, userWorkspaceId });
  expect(sql).toHaveBeenCalledWith(
    expect.anything(),
    workspaceId,
    userWorkspaceId,
  );
  await api.get(path + '/summary').expect(200, { unreadCount: 5 });
});

it('does not read applications or connections without permission and tolerates hidden labels', async () => {
  objectsPermissions.jobApplication.canReadObjectRecords = false;
  objectsPermissions.task.restrictedFields.title = { canRead: false };
  objectsPermissions.opportunity.restrictedFields.name = { canRead: false };
  owner.mockRejectedValueOnce(new ForbiddenException());
  const { body } = await api.get(path).expect(200);
  const { items } = inboxResponseSchema.parse(body);
  expect(items.map((row) => row.kind).sort()).toEqual([
    'deal',
    'task',
    'website_submission',
  ]);
  expect(
    items.filter((row) => !row.submission).every((row) => row.title === ''),
  ).toBe(true);
  expect(read).not.toHaveBeenCalledWith(
    'jobApplication',
    expect.anything(),
    expect.anything(),
  );
  expect(load).not.toHaveBeenCalled();
});

it('keeps other sources available when marketing or the sorting table is unavailable', async () => {
  delete process.env.MARKETING_INTERNAL_URL;
  load.mockRejectedValueOnce(Object.assign(new Error(), { code: '42P01' }));
  const { body } = await api.get(path).expect(200);
  expect(body.warnings).toEqual(['forms_unavailable']);
  expect(body.counts.byKind).toMatchObject({
    website_submission: 0,
    task: 2,
    mail_sorting: 0,
  });
});

it('respects hidden ownership and stage fields', async () => {
  objectsPermissions.jobApplication.restrictedFields.owner = { canRead: false };
  objectsPermissions.task.restrictedFields.assignee = { canRead: false };
  objectsPermissions.opportunity.restrictedFields.salesStage = {
    canRead: false,
  };
  load.mockResolvedValueOnce({ account: 'test', failures: 2 });
  await api.get(path + '/summary').expect(200, { unreadCount: 0 });
});

it.each([
  { kind: 'RECRUITMENT' },
  { kind: null },
  { sourceFormId: 'shebang-site:career' },
])('excludes non-inbox forms %j', async (overrides) => {
  records.websiteForm = [{ ...form, ...overrides }];
  try {
    const { body } = await api
      .get(path + '?kind=website_submission')
      .expect(200);
    expect(body.items).toEqual([]);
  } finally {
    records.websiteForm = [form];
  }
});

it('prioritizes task assignment over the form default', async () => {
  const tasks = records.task;
  records.task = [{ ...linked, assigneeId: other }];
  try {
    const { body } = await api
      .get(path + '?kind=website_submission')
      .expect(200);
    expect(body.items).toEqual([]);
    records.task = [];
    const { body: unassigned } = await api
      .get(path + '?kind=website_submission')
      .expect(200);
    expect(unassigned.items).toHaveLength(1);
  } finally {
    records.task = tasks;
  }
});

it('applies snoozes, reads and dismissals before kind filtering, then resurfaces changed deadlines', async () => {
  const dismissed = {
    item_key: 'task:' + id,
    dismissed_at: new Date(),
    dismissed_fingerprint: 'TODO|' + past,
  };
  sql.mockResolvedValue([
    dismissed,
    { item_key: 'deal:' + deal.id, snoozed_until: new Date(future) },
    { item_key: 'form:' + submission.id, read_at: new Date() },
  ]);
  const { body } = await api.get(path).expect(200);
  expect(body.counts).toMatchObject({
    active: 3,
    unread: 2,
    snoozed: 1,
    dismissed: 1,
  });
  await api.get(path + '/summary').expect(200, { unreadCount: 2 });
  const snoozed = await api.get(path + '?view=snoozed').expect(200);
  expect(snoozed.body.items[0].deal.id).toBe(deal.id);
  const done = await api.get(path + '?view=dismissed').expect(200);
  expect(done.body.items[0].task.id).toBe(id);
  dismissed.dismissed_fingerprint = 'TODO|previous';
  await api.get(path + '/summary').expect(200, { unreadCount: 3 });
});

it('rejects invalid filters, keys and actions and scopes valid writes to the user workspace', async () => {
  await api.get(path).set('anonymous', '1').expect(403);
  await api.get(path).set('token', 'PLAYGROUND').expect(403);
  await api.get(path + '?view=unknown').expect(400);
  await api
    .patch(path + '/invalid')
    .send({ action: 'read' })
    .expect(400);
  const url = path + '/task:' + id;
  await api.patch(url).send({ action: 'dismiss' }).expect(400);
  await api
    .patch(url)
    .send({ action: 'snooze', snoozedUntil: past })
    .expect(400);
  await api.patch(url).send({ action: 'read', memberId: other }).expect(400);
  expect(sql).not.toHaveBeenCalled();
  await api.patch(url).send({ action: 'read' }).expect(204);
  expect(sql.mock.calls[0].slice(1, 4)).toEqual([
    workspaceId,
    userWorkspaceId,
    'task:' + id,
  ]);
});

it('checks read and update access and retains ownership criteria on completion', async () => {
  const endpoint = path + '/tasks/' + id + '/complete';
  findOne.mockResolvedValueOnce(null).mockResolvedValue({ id });
  update
    .mockResolvedValueOnce({ affected: 0 })
    .mockResolvedValue({ affected: 1 });
  await api.post(endpoint).expect(404);
  await api.post(endpoint).expect(403);
  await api.post(endpoint).expect(204);
  expect(update).toHaveBeenCalledWith(
    expect.objectContaining({ id, assigneeId: memberId }),
    { status: 'DONE' },
  );
  objectsPermissions.task.canUpdateObjectRecords = false;
  await api.post(endpoint).expect(403);
  expect(update).toHaveBeenCalledTimes(2);
});

it.each(['task', 'assignee'])(
  'hides another member’s follow-up when %s is unreadable',
  async (restriction) => {
    const tasks = records.task;
    records.task = [{ ...linked, assigneeId: other }];
    if (restriction === 'task')
      objectsPermissions.task.canReadObjectRecords = false;
    else objectsPermissions.task.restrictedFields.assignee = { canRead: false };
    try {
      const { body } = await api
        .get(path + '?kind=website_submission')
        .expect(200);
      expect(body.items).toEqual([]);
    } finally {
      records.task = tasks;
    }
  },
);

it('excludes recruitment deals and hides the entire queue when engagement type is restricted', async () => {
  const url = path + '?kind=deal';
  const { body } = await api.get(url).expect(200);
  expect(body.items).toEqual([
    expect.objectContaining({ key: 'deal:' + deal.id }),
  ]);
  objectsPermissions.opportunity.restrictedFields.engagementType = {
    canRead: false,
  };
  const restricted = await api.get(url).expect(200);
  expect(restricted.body.items).toEqual([]);
});

it.each([{ code: '42P01' }, { driverError: { code: '42P01' } }])(
  'keeps reads available and returns 503 for writes when inbox state is missing (%j)',
  async (error) => {
    sql.mockRejectedValue(error);
    const warnings = ['inbox_state_unavailable'];
    const { body } = await api.get(path).expect(200);
    expect(body.warnings).toEqual(warnings);
    expect(body.counts.unread).toBe(5);
    const summary = await api.get(path + '/summary').expect(200);
    expect(inboxSummarySchema.parse(summary.body)).toEqual({
      unreadCount: 5,
      warnings,
    });
    await api
      .patch(path + '/task:' + id)
      .send({ action: 'read' })
      .expect(503);
  },
);

it('keeps snoozed work past seven days until completed, closed or reassigned', async () => {
  const createdAt = '2026-12-20T08:00:00.000Z';
  const snoozedUntil = '2026-12-28T09:00:00.000Z';
  const clock = jest
    .spyOn(Date, 'now')
    .mockReturnValue(Date.parse('2026-12-21T09:00:00Z'));
  const tasks = records.task;
  const applications = records.jobApplication;
  const undated = { ...task, createdAt, updatedAt: createdAt, dueAt: null };
  const candidate = { ...application, createdAt };
  records.task = [undated];
  records.jobApplication = [candidate];
  const keys = ['task:' + id, 'application:' + candidate.id];
  const work = async (view: string) => {
    const { body } = await api.get(path + '?view=' + view).expect(200);
    return inboxResponseSchema
      .parse(body)
      .items.filter((row) => row.task || row.application)
      .map((row) => row.key)
      .sort();
  };
  try {
    expect(await work('active')).toEqual([...keys].sort());
    for (const key of keys)
      await api
        .patch(path + '/' + key)
        .send({ action: 'snooze', snoozedUntil })
        .expect(204);
    sql.mockResolvedValue(
      keys.map((item_key) => ({
        item_key,
        snoozed_until: new Date(snoozedUntil),
      })),
    );
    clock.mockReturnValue(Date.parse('2026-12-27T12:00:00Z'));
    expect(await work('snoozed')).toEqual([...keys].sort());
    expect(await work('active')).toEqual([]);
    clock.mockReturnValue(Date.parse(snoozedUntil));
    read.mockClear();
    expect(await work('active')).toEqual([...keys].sort());
    for (const [object, savedId] of [
      ['task', id],
      ['jobApplication', candidate.id],
    ]) {
      expect(read).toHaveBeenCalledWith(
        object,
        expect.anything(),
        expect.arrayContaining([
          expect.objectContaining({
            id: expect.objectContaining({ value: [savedId] }),
          }),
        ]),
      );
    }
    undated.assigneeId = other;
    candidate.ownerId = other;
    expect(await work('active')).toEqual([]);
    undated.assigneeId = memberId;
    candidate.ownerId = memberId;
    undated.status = 'DONE';
    candidate.stage = 'CLOSED';
    expect(await work('active')).toEqual([]);
  } finally {
    clock.mockRestore();
    records.task = tasks;
    records.jobApplication = applications;
  }
});

it('preserves aged-out snoozed tasks and applications when explicitly unsnoozed to active', async () => {
  const clock = jest
    .spyOn(Date, 'now')
    .mockReturnValue(Date.parse('2026-12-27T12:00:00Z'));
  const tasks = records.task;
  const applications = records.jobApplication;
  const id = randomUUID();
  const appId = randomUUID();
  const old = new Date('2026-12-18T12:00:00Z').toISOString();
  records.task = [
    {
      id,
      title: 'Older follow-up',
      status: 'TODO',
      dueAt: null,
      assigneeId: memberId,
      createdAt: old,
      updatedAt: old,
    },
  ];
  records.jobApplication = [
    {
      id: appId,
      name: 'Older candidate',
      stage: 'APPLICATION',
      nextReviewDate: null,
      ownerId: memberId,
      createdAt: old,
      updatedAt: old,
    },
  ];
  try {
    sql.mockClear();
    await api
      .patch(path + '/task:' + id)
      .send({ action: 'unsnooze' })
      .expect(204);
    const [strings, ...values] = sql.mock.calls[0];
    expect(strings.join('?')).toContain("now() - interval '1 second'");
    expect(values).toContain(true);
    const expired = new Date(Date.now() - 1000);
    sql.mockResolvedValue([
      { item_key: 'task:' + id, snoozed_until: expired },
      { item_key: 'application:' + appId, snoozed_until: expired },
    ]);
    const active = await api.get(path + '?view=active').expect(200);
    const restored = active.body.items.filter(
      (row: { kind: string }) =>
        row.kind === 'task' || row.kind === 'application',
    );
    expect(restored.map((row: { key: string }) => row.key).sort()).toEqual(
      ['application:' + appId, 'task:' + id].sort(),
    );
    expect(
      restored.every(
        (row: { snoozedUntil: string | null }) => row.snoozedUntil === null,
      ),
    ).toBe(true);
    sql.mockResolvedValue([
      {
        item_key: 'task:' + id,
        snoozed_until: null,
        dismissed_at: new Date(),
        dismissed_fingerprint: 'TODO|',
      },
      {
        item_key: 'application:' + appId,
        snoozed_until: null,
        dismissed_at: new Date(),
        dismissed_fingerprint: 'APPLICATION|',
      },
    ]);
    const dismissed = await api.get(path + '?view=dismissed').expect(200);
    const hidden = dismissed.body.items.filter(
      (row: { kind: string }) =>
        row.kind === 'task' || row.kind === 'application',
    );
    expect(hidden.map((row: { key: string }) => row.key).sort()).toEqual(
      ['application:' + appId, 'task:' + id].sort(),
    );
  } finally {
    clock.mockRestore();
    records.task = tasks;
    records.jobApplication = applications;
  }
});

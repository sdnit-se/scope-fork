import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  websiteSubmissionsPage,
  type WebsiteIntakeItem,
} from 'twenty-shared/types';
import { v5 } from 'uuid';
import { CacheLockService } from 'src/engine/core-modules/cache-lock/cache-lock.service';
import {
  CacheLockException,
  CacheLockExceptionCode,
} from 'src/engine/core-modules/cache-lock/exceptions/cache-lock.exception';
import { JwtWrapperService } from 'src/engine/core-modules/jwt/services/jwt-wrapper.service';
import { PermissionsService } from 'src/engine/metadata-modules/permissions/permissions.service';
import { WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { getWorkspaceContext } from 'src/engine/twenty-orm/storage/orm-workspace-context.storage';
import { WebsiteIntake } from './website-intake';
import { WebsiteSubmissionsController } from './website-submissions.controller';
import { WebsiteSubmissionsService } from './website-submissions.service';

jest.mock(
  'src/engine/twenty-orm/storage/orm-workspace-context.storage',
  () => ({ getWorkspaceContext: jest.fn() }),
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

const path = '/rest/metadata/website-submissions';
const id = randomUUID(),
  memberId = randomUUID(),
  personId = randomUUID(),
  companyId = randomUUID(),
  formId = randomUUID();
const item: WebsiteIntakeItem = {
  id,
  submissionId: 'contact-1',
  sourceFormId: 'contact',
  formId,
  personId,
  submittedAt: new Date().toISOString(),
  receivedAt: new Date().toISOString(),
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
  email: 'malin@example.org',
  company: null,
  phone: null,
  message: 'Hello',
  eventName: null,
  newsletterOptIn: false,
  fields: [],
};
const page = {
  submissions: [item],
  nextCursor: null,
  counts: {
    open: 1,
    held: 0,
    spam: 0,
    handled: 0,
    byForm: { contact: 1 },
    events: [],
  },
};
const task = {
  id: v5('task', id),
  status: 'TODO',
  assigneeId: memberId,
  dueAt: null,
};
const form = {
  id: formId,
  name: 'Kontaktsida',
  sourceFormId: 'contact',
  kind: 'CONTACT_REQUEST',
  definitionSource: 'SITE',
  status: 'ACTIVE',
  followUpOwnerId: memberId,
};
const repository = (rows: object[]) => ({
  find: jest.fn().mockResolvedValue(rows),
  insert: jest.fn(),
  update: jest.fn().mockResolvedValue({ affected: 1 }),
  findOne: jest.fn().mockResolvedValue({ pointOfContactId: personId }),
});
const records = {
  person: repository([
    {
      id: personId,
      name: { firstName: 'Malin' },
      companyId,
      contactTypes: ['CUSTOMER'],
    },
  ]),
  company: repository([{ id: companyId, name: 'Scope' }]),
  websiteForm: repository([
    form,
    {
      ...form,
      id: randomUUID(),
      status: 'RETIRED',
      definitionSource: 'HUBSPOT_PUBLISHED',
    },
  ]),
  workspaceMember: repository([
    {
      id: memberId,
      name: { firstName: 'Anna' },
      userEmail: 'anna@example.org',
    },
  ]),
  opportunity: repository(
    ['QUALIFICATION', 'CLOSED_WON'].map((salesStage) => ({
      id: randomUUID(),
      pointOfContactId: personId,
      salesStage,
    })),
  ),
  task: repository([task]),
  taskTarget: repository([]),
};
const permissions = Object.fromEntries(
  Object.keys(records).map((key) => [
    key,
    {
      canReadObjectRecords: true,
      canUpdateObjectRecords: true,
      restrictedFields: {},
    },
  ]),
);
const context = {
  authContext: {
    type: 'user',
    userWorkspaceId: 'seller',
    workspace: { id: 'workspace' },
    workspaceMemberId: memberId,
  },
  objectIdByNameSingular: Object.fromEntries(
    Object.keys(records).map((key) => [key, key]),
  ),
  flatFieldMetadataMaps: {
    byUniversalIdentifier: ['salesStage', 'engagementType'].map((name) => ({
      name,
      id: name,
      isActive: true,
      objectMetadataId: 'opportunity',
    })),
  },
};
const getPermissions = jest
  .fn()
  .mockResolvedValue({ objectsPermissions: permissions });
const sign = jest.fn().mockResolvedValue('short-lived');
const upstream = jest.fn();
const answer = (data: object) =>
  upstream.mockResolvedValueOnce({ ok: true, json: async () => data });
const originalFetch = globalThis.fetch;
const originalUrl = process.env.MARKETING_INTERNAL_URL;
let app: INestApplication;
let api: ReturnType<typeof request>;
const locks = new Map<string, Promise<unknown>>();
const cacheLock = {
  withLock: async <TResult>(work: () => Promise<TResult>, key: string) => {
    const previous = locks.get(key) ?? Promise.resolve();
    const current = previous.then(work, work);
    locks.set(key, current);
    try {
      return await current;
    } finally {
      if (locks.get(key) === current) locks.delete(key);
    }
  },
};
const ormMock = {
  executeInWorkspaceContext: (work: () => unknown) => work(),
  getRepositoryWithContextPermissions: (name: keyof typeof records) =>
    records[name],
  runInWorkspaceTransaction: (work: (scope: object) => unknown) => work({}),
};
beforeAll(async () => {
  jest.useRealTimers();
  const module = await Test.createTestingModule({
    controllers: [WebsiteSubmissionsController],
    providers: [
      WebsiteSubmissionsService,
      {
        provide: JwtWrapperService,
        useValue: {
          extractJwtFromRequest: () => () => 'verified',
          signAsyncOrThrow: sign,
        },
      },
      {
        provide: WorkspaceOrmManager,
        useValue: ormMock,
      },
      {
        provide: PermissionsService,
        useValue: { getUserWorkspacePermissions: getPermissions },
      },
      {
        provide: CacheLockService,
        useValue: cacheLock,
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
          workspaceId: 'workspace',
          workspaceMemberId: memberId,
          userWorkspaceId: 'seller',
          authProvider: 'password',
          authenticatedAt: new Date(),
          tokenType: req.headers.token ?? 'ACCESS',
        });
      next();
    },
  );
  await app.init();
  api = request(app.getHttpServer());
  globalThis.fetch = upstream;
});
beforeEach(() => {
  process.env.MARKETING_INTERNAL_URL = 'http://marketing:9042/';
  (getWorkspaceContext as jest.Mock).mockReturnValue(context);
  upstream.mockReset();
});
afterAll(async () => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.MARKETING_INTERNAL_URL;
  else process.env.MARKETING_INTERNAL_URL = originalUrl;
  await app.close();
});

it('refuses anonymous and playground requests, bad filters and missing configuration', async () => {
  await api.get(path).set('anonymous', '1').expect(403);
  await api.get(path).set('token', 'PLAYGROUND').expect(403);
  await api.get(path + '?cursor=bad').expect(400);
  await api.get(path + '?extra=1').expect(400);
  await api
    .patch(path + '/' + id + '/triage')
    .send({ triageState: 'open', opportunityId: id })
    .expect(400);
  process.env.MARKETING_INTERNAL_URL = '  ';
  await api
    .get(path)
    .expect(503)
    .expect(({ body }) =>
      expect(body.message).toBe('Website forms service is not configured.'),
    );
  expect(upstream).not.toHaveBeenCalled();
});
it('forwards the verified bearer, batches CRM lookups and excludes retired forms', async () => {
  answer({ ...page, submissions: [item, { ...item, id: randomUUID() }] });
  const { body } = await api
    .get(path + '?q=a%26b')
    .expect(200)
    .expect('Cache-Control', 'private, no-store');
  expect(upstream).toHaveBeenCalledWith(
    'http://marketing:9042/intake/submissions?view=open&q=a%26b&limit=50',
    expect.objectContaining({
      redirect: 'error',
      headers: { Authorization: 'Bearer verified' },
    }),
  );
  expect(getPermissions).toHaveBeenCalledWith({
    workspaceId: 'workspace',
    userWorkspaceId: 'seller',
  });
  expect(body.submissions[0]).toMatchObject({
    person: { companyName: 'Scope', openOpportunityCount: 1 },
    task: { id: task.id, assigneeName: 'Anna' },
  });
  expect(body.activeForms).toHaveLength(1);
  expect(body.currentMemberId).toBe(memberId);
  expect(records.person.find).toHaveBeenCalledTimes(1);
  expect(records.opportunity.find).toHaveBeenCalledTimes(1);
  expect(records.task.find).toHaveBeenCalledTimes(1);
  expect(records.task.find.mock.calls[0][0].where.id.value).toEqual(
    expect.arrayContaining([task.id, v5('held-task', id)]),
  );
});
it('exchanges a resolved cookie session for a short-lived access token', async () => {
  const extractor = jest
    .spyOn(app.get(JwtWrapperService), 'extractJwtFromRequest')
    .mockReturnValueOnce(() => null);
  answer(page);
  await api.get(path).expect(200);
  expect(sign).toHaveBeenCalledWith(
    expect.objectContaining({
      sub: 'user',
      workspaceMemberId: memberId,
      type: 'ACCESS',
    }),
    { expiresIn: 60 },
  );
  expect(upstream.mock.calls[0][1].headers.Authorization).toBe(
    'Bearer short-lived',
  );
  extractor.mockRestore();
});
it('omits denied objects and skips unauthorized task updates', async () => {
  getPermissions.mockResolvedValueOnce({ objectsPermissions: {} });
  answer({ submission: item });
  const { body } = await api
    .patch(path + '/' + id + '/triage')
    .send({ triageState: 'handled' })
    .expect(200);
  expect(body.submission).toMatchObject({
    person: null,
    task: null,
    form: null,
    opportunity: null,
  });
  expect(records.person.find).not.toHaveBeenCalled();
  expect(records.task.update).not.toHaveBeenCalled();
});
it.each([
  ['handled', 'DONE'],
  ['spam', 'DONE'],
  ['open', 'TODO'],
])('syncs %s to the held task', async (triageState, status) => {
  const heldId = v5('held-task', id);
  records.task.find.mockResolvedValueOnce([
    { ...task, id: heldId, status: status === 'TODO' ? 'DONE' : 'TODO' },
  ]);
  answer({ submission: { ...item, state: 'held', triageState } });
  await api
    .patch(path + '/' + id + '/triage')
    .send({ triageState })
    .expect(200);
  expect(records.task.update).toHaveBeenCalledWith(heldId, { status });
});
it('creates a deterministic follow-up and targets its contact', async () => {
  answer(page);
  records.task.find.mockResolvedValueOnce([]);
  await api
    .post(path + '/' + id + '/assign')
    .send({ assigneeId: memberId })
    .expect(200);
  expect(records.task.insert).toHaveBeenCalledWith({
    id: v5('task', id),
    title: 'Follow up Kontaktsida: Malin',
    assigneeId: memberId,
    status: 'TODO',
  });
  expect(records.taskTarget.insert).toHaveBeenCalledWith(
    expect.objectContaining({
      targetPersonId: personId,
      taskId: v5('task', id),
    }),
  );
});
it('reopens a handled submission and its completed task on assignment', async () => {
  answer({ ...page, submissions: [{ ...item, triageState: 'handled' }] });
  answer({ submission: item });
  records.task.find
    .mockResolvedValueOnce([{ ...task, status: 'DONE' }])
    .mockResolvedValueOnce([{ ...task, status: 'DONE' }]);
  await api
    .post(path + '/' + id + '/assign')
    .send({ assigneeId: memberId })
    .expect(200);
  expect(records.task.update).toHaveBeenCalledWith(task.id, {
    assigneeId: memberId,
  });
  expect(records.task.update).toHaveBeenCalledWith(task.id, { status: 'TODO' });
  expect(JSON.parse(upstream.mock.calls[1][1].body)).toEqual({
    triageState: 'open',
  });
});
it.each([true, false])(
  'creates and links one opportunity (Consulting fields present: %s)',
  async (custom) => {
    if (!custom)
      (getWorkspaceContext as jest.Mock).mockReturnValue({
        ...context,
        flatFieldMetadataMaps: { byUniversalIdentifier: {} },
      });
    const opportunityId = v5('opportunity', id);
    answer(page);
    answer({ submission: { ...item, opportunityId, triageState: 'handled' } });
    await api
      .post(path + '/' + id + '/deal')
      .send({})
      .expect(200);
    expect(records.opportunity.insert).toHaveBeenCalledWith(
      {
        id: opportunityId,
        pointOfContactId: personId,
        companyId,
        ownerId: memberId,
        name: 'Scope – Kontaktsida',
        amount: { amountMicros: null, currencyCode: 'SEK' },
        ...(custom
          ? { salesStage: 'QUALIFICATION', engagementType: 'CONSULTING' }
          : { stage: 'NEW' }),
      },
      { onConflictDoNothing: true },
    );
    expect(JSON.parse(upstream.mock.calls[1][1].body)).toEqual({
      opportunityId,
      triageState: 'handled',
    });
    expect(records.task.update).toHaveBeenCalledWith(task.id, {
      status: 'DONE',
    });
  },
);
it('finds an older submission through the marketing cursor and requeues it', async () => {
  answer({ ...page, submissions: [], nextCursor: item.receivedAt + '|' + id });
  answer(page);
  await api.get(path + '/' + id).expect(200);
  expect(upstream.mock.calls[1][0]).toContain('cursor=');
  answer({ requeued: true });
  await api.post(path + '/' + id + '/requeue').expect(200, { requeued: true });
  expect(upstream.mock.calls[2][0]).toMatch(/\/requeue$/);
});
it('limits owner changes to permitted active site forms', async () => {
  const endpoint = path + '/forms/' + formId + '/owner';
  getPermissions.mockResolvedValueOnce({ objectsPermissions: {} });
  await api.patch(endpoint).send({ followUpOwnerId: null }).expect(403);
  await api.patch(endpoint).send({ followUpOwnerId: memberId }).expect(200);
  expect(records.websiteForm.update).toHaveBeenCalledWith(
    {
      id: formId,
      definitionSource: 'SITE',
      status: 'ACTIVE',
      kind: form.kind,
      sourceFormId: form.sourceFormId,
    },
    { followUpOwnerId: memberId },
  );
});
it('rejects assignments outside the workspace before updating the task', async () => {
  answer(page);
  await api
    .post(path + '/' + id + '/assign')
    .send({ assigneeId: randomUUID() })
    .expect(403);
  expect(records.task.update).not.toHaveBeenCalled();
  expect(records.task.insert).not.toHaveBeenCalled();
});
it('does not create or link deals without write access', async () => {
  answer(page);
  getPermissions.mockResolvedValueOnce({
    objectsPermissions: {
      ...permissions,
      opportunity: {
        ...permissions.opportunity,
        canUpdateObjectRecords: false,
      },
    },
  });
  await api
    .post(path + '/' + id + '/deal')
    .send({})
    .expect(403);
  expect(records.opportunity.insert).not.toHaveBeenCalled();
  expect(upstream).toHaveBeenCalledTimes(1);
});
it('does not expose malformed upstream data or errors to the caller', async () => {
  answer({ submissions: [{ email: 'private@example.org' }] });
  const result = await api.get(path).expect(502);
  expect(result.text).not.toContain('private@example.org');
});

it.each([
  { kind: 'RECRUITMENT' },
  { kind: null },
  { sourceFormId: 'shebang-site:career' },
])(
  'excludes private forms from enrichment and owner edits for %j',
  async (changes) => {
    const hidden = { ...form, ...changes };
    records.websiteForm.find
      .mockResolvedValueOnce([hidden])
      .mockResolvedValueOnce([hidden]);
    answer(page);
    const { body } = await api.get(path).expect(200);
    expect(body.activeForms).toEqual([]);
    expect(body.submissions[0].form).toBeNull();
    await api
      .patch(path + '/forms/' + formId + '/owner')
      .send({ followUpOwnerId: memberId })
      .expect(404);
    expect(records.websiteForm.update).not.toHaveBeenCalled();
  },
);

it('returns a valid page when labels are hidden by field permissions', async () => {
  const objects = [
    'websiteForm',
    'opportunity',
    'company',
    'person',
    'workspaceMember',
    'task',
  ];
  const fields = objects.map((objectMetadataId) => ({
    objectMetadataId,
    name: objectMetadataId === 'task' ? 'title' : 'name',
    id: objectMetadataId + '-label',
    isActive: true,
  }));
  (getWorkspaceContext as jest.Mock).mockReturnValue({
    ...context,
    flatFieldMetadataMaps: { byUniversalIdentifier: fields },
  });
  getPermissions.mockResolvedValueOnce({
    objectsPermissions: {
      ...permissions,
      ...Object.fromEntries(
        fields.map((field) => [
          field.objectMetadataId,
          {
            ...permissions[field.objectMetadataId],
            restrictedFields: { [field.id]: { canRead: false } },
          },
        ]),
      ),
    },
  });
  const opportunityId = randomUUID();
  records.websiteForm.find.mockResolvedValueOnce([
    { ...form, name: undefined },
  ]);
  records.opportunity.find.mockResolvedValueOnce([{ id: opportunityId }]);
  records.company.find.mockResolvedValueOnce([{ id: companyId }]);
  records.person.find.mockResolvedValueOnce([{ id: personId, companyId }]);
  records.workspaceMember.find.mockResolvedValueOnce([{ id: memberId }]);
  answer({ ...page, submissions: [{ ...item, opportunityId }] });
  const { body } = await api.get(path).expect(200);
  const data = websiteSubmissionsPage.parse(body);
  expect(data.submissions[0]).toMatchObject({
    form: { name: 'contact' },
    opportunity: { name: '' },
    person: { name: '', companyName: null },
  });
  for (const repository of [
    records.websiteForm,
    records.opportunity,
    records.company,
    records.person,
    records.workspaceMember,
  ]) {
    expect(repository.find.mock.calls[0][0].select).not.toContain('name');
  }
});

it.each(['assign', 'deal'])(
  'rejects %s until the worker has processed a pending submission',
  async (action) => {
    answer({ ...page, submissions: [{ ...item, state: 'pending' }] });
    const { body } = await api
      .post(path + '/' + id + '/' + action)
      .send(action === 'assign' ? { assigneeId: memberId } : {})
      .expect(409);
    expect(body.message).toMatch(/processing/);
    expect(records.task.insert).not.toHaveBeenCalled();
    expect(records.task.update).not.toHaveBeenCalled();
    expect(records.opportunity.insert).not.toHaveBeenCalled();
    expect(upstream).toHaveBeenCalledTimes(1);
  },
);

it('reopens only the processed follow-up and closes the obsolete held task', async () => {
  const held = { ...task, id: v5('held-task', id) };
  records.task.find.mockResolvedValueOnce([held, { ...task, status: 'DONE' }]);
  answer({ submission: item });
  await api
    .patch(path + '/' + id + '/triage')
    .send({ triageState: 'open' })
    .expect(200);
  expect(records.task.update.mock.calls).toEqual([
    [held.id, { status: 'DONE' }],
    [task.id, { status: 'TODO' }],
  ]);
});

it('never assigns a processed submission to its obsolete held task', async () => {
  records.task.find.mockResolvedValueOnce([
    { ...task, id: v5('held-task', id), status: 'DONE' },
  ]);
  answer(page);
  await api
    .post(path + '/' + id + '/assign')
    .send({ assigneeId: memberId })
    .expect(200);
  expect(records.task.insert).toHaveBeenCalledWith(
    expect.objectContaining({ id: task.id }),
  );
  expect(records.task.update).not.toHaveBeenCalled();
});

it('serializes overlapping mark done and reopen across separate service instances', async () => {
  const firstInstance = app.get(WebsiteSubmissionsService);
  const secondInstance = new WebsiteSubmissionsService(
    ormMock as unknown as WorkspaceOrmManager,
    {
      getUserWorkspacePermissions: getPermissions,
    } as unknown as PermissionsService,
    cacheLock as unknown as CacheLockService,
  );
  const intake = new WebsiteIntake('http://marketing', 'test');
  let finish!: (value: WebsiteIntakeItem) => void;
  const first = new Promise<WebsiteIntakeItem>((resolve) => {
    finish = resolve;
  });
  const patch = jest
    .spyOn(intake, 'patch')
    .mockReturnValueOnce(first)
    .mockResolvedValueOnce(item);
  let status = 'TODO';
  records.task.find.mockImplementation(async () => [{ ...task, status }]);
  records.task.update.mockImplementation(async (_, changes) => {
    status = changes.status;
    return { affected: 1 };
  });
  try {
    const done = firstInstance.triage(intake, id, { triageState: 'handled' });
    const reopen = secondInstance.triage(intake, id, { triageState: 'open' });
    await new Promise((resolve) => setImmediate(resolve));
    expect(patch).toHaveBeenCalledTimes(1);
    finish({ ...item, triageState: 'handled' });
    const results = await Promise.all([done, reopen]);
    expect(results.map((result) => result.submission.task?.status)).toEqual([
      'DONE',
      'TODO',
    ]);
    expect(status).toBe('TODO');
  } finally {
    records.task.find.mockResolvedValue([task]);
    records.task.update.mockResolvedValue({ affected: 1 });
  }
});

it('maps distributed lock acquisition timeouts to 409 Conflict', async () => {
  const timedOut = new WebsiteSubmissionsService(
    ormMock as unknown as WorkspaceOrmManager,
    {
      getUserWorkspacePermissions: getPermissions,
    } as unknown as PermissionsService,
    {
      withLock: jest
        .fn()
        .mockRejectedValue(
          new CacheLockException(
            'timeout',
            CacheLockExceptionCode.LOCK_ACQUISITION_TIMEOUT,
          ),
        ),
    } as unknown as CacheLockService,
  );
  await expect(
    timedOut.triage(new WebsiteIntake('http://marketing', 'test'), id, {
      triageState: 'handled',
    }),
  ).rejects.toMatchObject({ status: 409 });
});

it('uses the returned triage state and surfaces zero-row updates so a retry can repair them', async () => {
  const endpoint = path + '/' + id + '/triage';
  records.task.update.mockResolvedValueOnce({ affected: 0 });
  for (const result of [403, 200]) {
    answer({ submission: { ...item, triageState: 'handled' } });
    await api.patch(endpoint).send({ triageState: 'open' }).expect(result);
  }
  expect(records.task.update.mock.calls).toEqual([
    [task.id, { status: 'DONE' }],
    [task.id, { status: 'DONE' }],
  ]);
});

it('reuses the committed follow-up after marketing failed to reopen it', async () => {
  const handled = {
    ...page,
    submissions: [{ ...item, triageState: 'handled' }],
  };
  answer(handled);
  upstream.mockResolvedValueOnce({ ok: false, status: 503 });
  answer(handled);
  answer({ submission: item });
  records.task.find
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ ...task, status: 'DONE' }])
    .mockResolvedValueOnce([{ ...task, status: 'DONE' }]);
  for (const result of [502, 200]) {
    await api
      .post(path + '/' + id + '/assign')
      .send({ assigneeId: memberId })
      .expect(result);
  }
  expect(records.task.insert).toHaveBeenCalledTimes(1);
  expect(records.taskTarget.insert).toHaveBeenCalledTimes(1);
  expect(records.task.update).toHaveBeenCalledWith(task.id, { status: 'TODO' });
});

it('retries the same deal without overwriting seller edits after a failed link', async () => {
  const opportunityId = v5('opportunity', id);
  answer(page);
  upstream.mockResolvedValueOnce({ ok: false, status: 503 });
  answer(page);
  answer({ submission: { ...item, opportunityId, triageState: 'handled' } });
  for (const result of [502, 200]) {
    await api
      .post(path + '/' + id + '/deal')
      .send({})
      .expect(result);
  }
  expect(records.opportunity.insert).toHaveBeenCalledTimes(2);
  for (const [deal, options] of records.opportunity.insert.mock.calls) {
    expect(deal.id).toBe(opportunityId);
    expect(options).toEqual({ onConflictDoNothing: true });
  }
});

it('never reopens either task while a requeued submission is pending', async () => {
  const closed = { ...task, status: 'DONE' };
  records.task.find.mockResolvedValueOnce([
    closed,
    { ...closed, id: v5('held-task', id) },
  ]);
  answer({ submission: { ...item, state: 'pending' } });
  const { body } = await api
    .patch(path + '/' + id + '/triage')
    .send({ triageState: 'open' })
    .expect(200);
  expect(body.submission.task).toBeNull();
  expect(records.task.update).not.toHaveBeenCalled();
});

it('preserves a worker-created TODO task when reopening a pending submission', async () => {
  const held = { ...task, id: v5('held-task', id), status: 'TODO' };
  records.task.find.mockResolvedValueOnce([task, held]);
  answer({ submission: { ...item, state: 'pending', triageState: 'open' } });
  await api
    .patch(path + '/' + id + '/triage')
    .send({ triageState: 'open' })
    .expect(200);
  expect(records.task.update.mock.calls).toEqual([
    [held.id, { status: 'DONE' }],
  ]);
});

it('repairs a failed task write after marketing has linked the deal', async () => {
  const opportunityId = v5('opportunity', id);
  const linked = { ...item, triageState: 'handled', opportunityId };
  answer(page);
  answer({ submission: linked });
  records.task.update.mockResolvedValueOnce({ affected: 0 });
  await api
    .post(path + '/' + id + '/deal')
    .send({})
    .expect(403);
  answer({ ...page, submissions: [linked] });
  answer({ submission: linked });
  records.opportunity.find.mockResolvedValueOnce([
    { id: opportunityId, name: 'Edited deal' },
  ]);
  await api
    .post(path + '/' + id + '/deal')
    .send({})
    .expect(200);
  expect(records.opportunity.insert).toHaveBeenCalledTimes(1);
  expect(records.task.update.mock.calls).toEqual([
    [task.id, { status: 'DONE' }],
    [task.id, { status: 'DONE' }],
  ]);
});

import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const local = createRequire(`${process.cwd()}/package.json`);
const { computePackageJsonChecksum } = local('twenty-shared/application');

const server = process.env.SERVER_URL;
const origin = server;

const call = async (path, token, query, variables = {}) => {
  const response = await fetch(`${server}/${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });
  const answer = await response.json();
  if (answer.errors) throw new Error(JSON.stringify(answer.errors));
  return answer.data;
};

const signIn = async (email) => {
  const { getLoginTokenFromCredentials: login } = await call(
    'metadata',
    null,
    `mutation ($email: String!, $origin: String!) {
      getLoginTokenFromCredentials(email: $email, password: "tim@apple.dev", origin: $origin) { loginToken { token } }
    }`,
    { email, origin },
  );
  const exchanged = await fetch(`${server}/metadata`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, 'x-twenty-session-cookie': '1' },
    body: JSON.stringify({
      query: `mutation ($token: String!, $origin: String!) {
        getAuthTokensFromLoginToken(loginToken: $token, origin: $origin) {
          tokens { accessOrWorkspaceAgnosticToken { token } }
        }
      }`,
      variables: { token: login.loginToken.token, origin },
    }),
  });
  const session = exchanged.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0].split('='))
    .find(([name]) => name.endsWith('twenty-session'))[1];
  const auth = (await exchanged.json()).data.getAuthTokensFromLoginToken;
  const token = auth.tokens.accessOrWorkspaceAgnosticToken.token;
  const { currentUser } = await call(
    'metadata',
    token,
    '{ currentUser { workspaceMember { id } } }',
  );
  return { token, session, member: currentUser.workspaceMember.id };
};

if (process.argv[3] === 'restarted') {
  const captured = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const { person, authors } = captured.writes;
  for (const write of [
    'mutation ($id: UUID!) { updatePerson(id: $id, data: { captureNote: "Captured: after a restart" }) { id } }',
    'mutation ($id: UUID!) { destroyPerson(id: $id) { id } }',
  ]) {
    await call('graphql', captured.admin.token, write, { id: person });
  }
  authors.push(authors[0], null);
  writeFileSync(process.argv[2], `${JSON.stringify(captured, null, 2)}\n`);
  process.exit(0);
}

const admin = await signIn('tim@apple.dev');
const metadata = (query, variables) =>
  call('metadata', admin.token, query, variables);

const { getRoles: roles } = await metadata('{ getRoles { id label } }');
const adminRole = roles.find((role) => role.label === 'Admin').id;
const { objects } = await metadata(
  `{ objects(paging: { first: 200 }) { edges { node { id nameSingular universalIdentifier
    fields(paging: { first: 200 }) { edges { node { id name } } } } } } }`,
);
const object = (name) =>
  objects.edges.find((edge) => edge.node.nameSingular === name).node;
const field = (owner, name) =>
  owner.fields.edges.find((edge) => edge.node.name === name).node.id;
const person = object('person');
const company = object('company');

const settled = async (change) => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await change();
    } catch (error) {
      if (attempt > 120 || !String(error).includes('DEFERRED_WORKSPACE_MIGRATION_ACTIONS_IN_PROGRESS')) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
};
const created = (input) =>
  settled(() =>
    metadata('mutation ($input: CreateOneFieldMetadataInput!) { createOneField(input: $input) { id } }', {
      input: { field: { isLabelSyncedWithName: false, ...input } },
    }),
  );
const { createOneObject: gadget } = await metadata(
  'mutation ($input: CreateOneObjectInput!) { createOneObject(input: $input) { id } }',
  { input: { object: { nameSingular: 'gadget', namePlural: 'gadgets', labelSingular: 'Gadget', labelPlural: 'Gadgets', isLabelSyncedWithName: false } } },
);
const sizes = [
  { label: 'Small', value: 'SMALL', color: 'green', position: 0 },
  { label: 'Large', value: 'LARGE', color: 'red', position: 1 },
];
for (const [name, type, extra] of [
  ['remark', 'TEXT'], ['serial', 'UUID'], ['size', 'SELECT', { options: sizes }],
  ['fits', 'MULTI_SELECT', { options: sizes }], ['price', 'CURRENCY'], ['active', 'BOOLEAN'],
  ['weight', 'NUMBER'], ['madeOn', 'DATE'], ['checkedAt', 'DATE_TIME'], ['site', 'LINKS'],
  ['manual', 'RICH_TEXT'], ['depot', 'ADDRESS'], ['tags', 'ARRAY'], ['contactEmails', 'EMAILS'],
  ['keeper', 'FULL_NAME'], ['hotline', 'PHONES'], ['papers', 'FILES', { settings: { maxNumberOfValues: 10 } }],
]) {
  await created({ objectMetadataId: gadget.id, name, label: name, type, ...extra });
}
const dashboard = object('dashboard');
const workspaceMember = object('workspaceMember');
for (const [name, target, back] of [
  ['maker', company, 'madeGadgets'], ['holder', person, 'heldGadgets'], ['chore', dashboard, 'gadgets'], ['steward', workspaceMember, 'stewardedGadgets'],
]) {
  await created({
    objectMetadataId: gadget.id, name, label: name, type: 'RELATION',
    relationCreationPayload: { type: 'MANY_TO_ONE', targetObjectMetadataId: target.id, targetFieldLabel: back, targetFieldIcon: 'IconBox' },
  });
}
await settled(() =>
  metadata('mutation ($id: UUID!) { updateOneField(input: { id: $id, update: { isActive: false } }) { id } }', {
    id: field(person, 'linkedinLink'),
  }),
);
await settled(() =>
  metadata('mutation ($id: UUID!) { updateOneObject(input: { id: $id, update: { isActive: false } }) { id } }', { id: dashboard.id }),
);

const role = async (label, permissions) => {
  const { createOneRole } = await metadata(
    `mutation ($input: CreateRoleInput!) { createOneRole(createRoleInput: $input) { id } }`,
    {
      input: {
        label,
        canReadAllObjectRecords: true,
        canUpdateAllObjectRecords: true,
        canSoftDeleteAllObjectRecords: true,
        canDestroyAllObjectRecords: true,
        canBeAssignedToUsers: true,
      },
    },
  );
  await permissions(createOneRole.id);
  return createOneRole.id;
};

const unreadableObject = (owner) => (roleId) =>
  metadata(
    `mutation ($input: UpsertObjectPermissionsInput!) {
      upsertObjectPermissions(upsertObjectPermissionsInput: $input) { objectMetadataId }
    }`,
    {
      input: {
        roleId,
        objectPermissions: [
          {
            objectMetadataId: owner.id,
            canReadObjectRecords: false,
            canUpdateObjectRecords: false,
            canSoftDeleteObjectRecords: false,
            canDestroyObjectRecords: false,
          },
        ],
      },
    },
  );

const unreadableField = (owner, name) => (roleId) =>
  metadata(
    `mutation ($input: UpsertFieldPermissionsInput!) {
      upsertFieldPermissions(upsertFieldPermissionsInput: $input) { fieldMetadataId }
    }`,
    {
      input: {
        roleId,
        fieldPermissions: [
          {
            objectMetadataId: owner.id,
            fieldMetadataId: field(owner, name),
            canReadFieldValue: false,
            canUpdateFieldValue: false,
          },
        ],
      },
    },
  );

const blindRole = await role('Scope test: no people', unreadableObject(person));
const maskedRole = await role(
  'Scope test: no e-mail',
  unreadableField(person, 'emails'),
);
const untitledRole = await role(
  'Scope test: no job title',
  unreadableField(person, 'jobTitle'),
);
const companylessRole = await role(
  'Scope test: no companies',
  unreadableObject(company),
);
const frozenRole = await role('Scope test: may not update people', (roleId) =>
  metadata(
    `mutation ($input: UpsertObjectPermissionsInput!) {
      upsertObjectPermissions(upsertObjectPermissionsInput: $input) { objectMetadataId }
    }`,
    {
      input: {
        roleId,
        objectPermissions: [
          {
            objectMetadataId: person.id,
            canReadObjectRecords: true,
            canUpdateObjectRecords: false,
            canSoftDeleteObjectRecords: false,
            canDestroyObjectRecords: false,
          },
        ],
      },
    },
  ),
);
const titleLockedRole = await role('Scope test: may not update job titles', (roleId) =>
  metadata(
    `mutation ($input: UpsertFieldPermissionsInput!) {
      upsertFieldPermissions(upsertFieldPermissionsInput: $input) { fieldMetadataId }
    }`,
    {
      input: {
        roleId,
        fieldPermissions: [
          {
            objectMetadataId: person.id,
            fieldMetadataId: field(person, 'jobTitle'),
            canReadFieldValue: null,
            canUpdateFieldValue: false,
          },
        ],
      },
    },
  ),
);

const probe = {
  application: '5c09e7a1-0000-4000-8000-000000000001',
  role: '5c09e7a1-0000-4000-8000-000000000002',
  object: '5c09e7a1-0000-4000-8000-000000000003',
  relation: '5c09e7a1-0000-4000-8000-000000000004',
  inverse: '5c09e7a1-0000-4000-8000-000000000005',
  name: '5c09e7a1-0000-4000-8000-000000000006',
  function: '5c09e7a1-0000-4000-8000-000000000007',
};
await metadata(
  `mutation ($input: CreateApplicationRegistrationInput!) {
    createApplicationRegistration(input: $input) { applicationRegistration { id } }
  }`,
  { input: { name: 'Scope probe', universalIdentifier: probe.application } },
);
await metadata(
  `mutation ($id: String!) {
    createDevelopmentApplication(universalIdentifier: $id, name: "Scope probe") { id }
  }`,
  { id: probe.application },
);
const upload = async (folder, path, text) => {
  const form = new FormData();
  form.append(
    'operations',
    JSON.stringify({
      query: `mutation ($file: Upload!, $id: String!) {
        uploadApplicationFile(file: $file, applicationUniversalIdentifier: $id,
          fileFolder: ${folder}, filePath: "${path}") { id }
      }`,
      variables: { file: null, id: probe.application },
    }),
  );
  form.append('map', JSON.stringify({ 0: ['variables.file'] }));
  form.append('0', new Blob([text]), path);
  const uploaded = await fetch(`${server}/metadata`, {
    method: 'POST',
    headers: { authorization: `Bearer ${admin.token}`, 'apollo-require-preflight': 'true' },
    body: form,
  }).then((response) => response.json());
  if (uploaded.errors) throw new Error(JSON.stringify(uploaded.errors));
};
const packageJson = JSON.stringify({ name: 'scope-probe', version: '1.0.0' });
await upload('Dependencies', 'package.json', packageJson);
await upload(
  'BuiltLogicFunction',
  'author.mjs',
  `export async function handler(event) {
    const title = event?.properties?.diff?.jobTitle?.after;
    if (typeof title !== 'string' || !title.endsWith(', please')) return;
    await fetch(process.env.TWENTY_API_URL + '/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + process.env.TWENTY_APP_APPLICATION_ACCESS_TOKEN },
      body: JSON.stringify({
        query: 'mutation ($id: UUID!, $title: String) { updatePerson(id: $id, data: { jobTitle: $title }) { id } }',
        variables: { id: event.recordId, title: title.slice(0, -', please'.length) },
      }),
    });
  }`,
);
await metadata(
  'mutation ($manifest: JSON!) { syncApplication(manifest: $manifest) { actions } }',
  {
    manifest: {
      application: {
        universalIdentifier: probe.application,
        defaultRoleUniversalIdentifier: probe.role,
        displayName: 'Scope probe',
        description: 'A relation to people whose read is switched off',
        applicationVariables: {},
        packageJsonChecksum: computePackageJsonChecksum(packageJson),
        yarnLockChecksum: null,
      },
      roles: [
        {
          universalIdentifier: probe.role,
          label: 'Scope probe',
          canReadAllObjectRecords: true,
          canUpdateAllObjectRecords: true,
        },
      ],
      objects: [
        {
          universalIdentifier: probe.object,
          nameSingular: 'scopeProbe',
          namePlural: 'scopeProbes',
          labelSingular: 'Scope probe',
          labelPlural: 'Scope probes',
          labelIdentifierFieldMetadataUniversalIdentifier: probe.name,
          fields: [
            { universalIdentifier: probe.name, type: 'TEXT', name: 'name', label: 'Name' },
          ],
        },
      ],
      fields: [
        {
          universalIdentifier: probe.relation,
          objectUniversalIdentifier: probe.object,
          type: 'RELATION',
          name: 'person',
          label: 'Person',
          disabledFieldPermissionActions: ['canReadFieldValue'],
          relationTargetFieldMetadataUniversalIdentifier: probe.inverse,
          relationTargetObjectMetadataUniversalIdentifier:
            person.universalIdentifier,
          universalSettings: {
            relationType: 'MANY_TO_ONE',
            joinColumnName: 'personId',
            onDelete: 'SET_NULL',
          },
        },
        {
          universalIdentifier: probe.inverse,
          objectUniversalIdentifier: person.universalIdentifier,
          type: 'RELATION',
          name: 'scopeProbes',
          label: 'Scope probes',
          relationTargetFieldMetadataUniversalIdentifier: probe.relation,
          relationTargetObjectMetadataUniversalIdentifier: probe.object,
          universalSettings: { relationType: 'ONE_TO_MANY' },
        },
      ],
      permissionFlags: [],
      skills: [],
      agents: [],
      logicFunctions: [
        {
          universalIdentifier: probe.function,
          name: 'scope-probe-author',
          timeoutSeconds: 30,
          sourceHandlerPath: 'src/author.ts',
          builtHandlerPath: 'author.mjs',
          builtHandlerChecksum: 'author',
          handlerName: 'handler',
          databaseEventTriggerSettings: { eventName: 'person.updated' },
        },
      ],
      frontComponents: [],
      publicAssets: [],
      views: [],
      viewFields: [],
      navigationMenuItems: [],
      pageLayouts: [],
      pageLayoutTabs: [],
      pageLayoutWidgets: [],
      commandMenuItems: [],
      timelineActivityTypes: [],
      settingsMenuItems: [],
    },
  },
);

const member = async (email, roleId) => {
  const { member } = await signIn(email);
  await metadata(
    `mutation ($member: UUID!, $role: UUID!) {
      updateWorkspaceMemberRole(workspaceMemberId: $member, roleId: $role) { id }
    }`,
    { member, role: roleId },
  );
  return signIn(email);
};

const key = async (name) => {
  const expiresAt = '2126-01-01T00:00:00.000Z';
  const { createApiKey } = await metadata(
    `mutation ($input: CreateApiKeyInput!) { createApiKey(input: $input) { id } }`,
    { input: { name, expiresAt, roleId: adminRole } },
  );
  const { generateApiKeyToken } = await metadata(
    `mutation ($id: UUID!, $expiresAt: String!) {
      generateApiKeyToken(apiKeyId: $id, expiresAt: $expiresAt) { token }
    }`,
    { id: createApiKey.id, expiresAt },
  );
  return { token: generateApiKeyToken.token, key: createApiKey.id };
};

const blind = await member('jony.ive@apple.dev', blindRole);
const masked = await member('phil.schiler@apple.dev', maskedRole);
const untitled = await member('aaron.munoz185@apple.dev', untitledRole);
const companyless = await member('aaron.ortiz245@apple.dev', companylessRole);
const frozen = await member('aaron.perry417@apple.dev', frozenRole);
const titleLocked = await member('aaron.silva834@apple.dev', titleLockedRole);
const live = await key('Scope test');
const revoked = await key('Scope test, revoked');
await metadata(
  'mutation ($id: UUID!) { revokeApiKey(input: { id: $id }) { id } }',
  { id: revoked.key },
);

const graphql = (token, query, variables) => call('graphql', token, query, variables);
const { people } = await graphql(admin.token, '{ people(first: 1) { edges { node { id } } } }');
const subject = people.edges[0].node.id;
const title = (token, jobTitle) =>
  graphql(
    token,
    'mutation ($id: UUID!, $title: String) { updatePerson(id: $id, data: { jobTitle: $title }) { id } }',
    { id: subject, title: jobTitle },
  );
await title(admin.token, 'Captured: a member');
await title(live.token, 'Captured: an API key');
await title(admin.token, 'Captured: an application, please');
const titled = async () =>
  (await graphql(admin.token, `{ person(filter: { id: { eq: "${subject}" } }) { jobTitle } }`))
    .person.jobTitle;
for (let tries = 0; (await titled()) !== 'Captured: an application'; tries++) {
  if (tries === 60) throw new Error('The probe function did not write the person');
  await new Promise((resolve) => setTimeout(resolve, 500));
}
await metadata(
  'mutation ($input: CreateOneFieldMetadataInput!) { createOneField(input: $input) { id } }',
  { input: { field: { objectMetadataId: person.id, type: 'TEXT', name: 'captureNote', label: 'Capture note' } } },
);
const { currentUser } = await metadata(
  '{ currentUser { workspaceMember { name { firstName lastName } } } }',
);
const { firstName, lastName } = currentUser.workspaceMember.name;
const { findManyApplications } = await metadata('{ findManyApplications { id universalIdentifier } }');
const application = findManyApplications.find(
  (one) => one.universalIdentifier === probe.application,
).id;
const tim = { source: 'MANUAL', member: admin.member, name: `${firstName} ${lastName}`, context: {} };
const writes = {
  person: subject,
  authors: [
    tim,
    { source: 'API', member: null, name: 'Scope test', context: {} },
    tim,
    { source: 'APPLICATION', member: null, name: 'Scope probe', context: { applicationId: application } },
  ],
};

const { Client } = local('pg');
const database = new Client({ connectionString: process.env.PG_DATABASE_URL });
await database.connect();
const workspace = JSON.parse(Buffer.from(admin.token.split('.')[1], 'base64url')).workspaceId;
const { rows: [{ databaseSchema }] } = await database.query(
  'SELECT "databaseSchema" FROM core.workspace WHERE id = $1',
  [workspace],
);
const stored = async (id, columns) =>
  (
    await database.query(
      `SELECT ${columns} AS row FROM ${database.escapeIdentifier(databaseSchema)}.person p WHERE id = $1`,
      [id],
    )
  ).rows[0].row;
const twentyData = (set) => ({
  ...(set.name && { name: { firstName: set.name.first, lastName: set.name.last } }),
  ...('jobTitle' in set && { jobTitle: set.jobTitle }),
  ...(set.emails && {
    emails: { primaryEmail: set.emails.primary, additionalEmails: set.emails.additional },
  }),
});
const attempt = async (query, variables) => {
  const response = await fetch(`${server}/graphql`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ query, variables }),
  });
  return response.json();
};
const create = async (set) => {
  const { data, errors } = await attempt(
    'mutation ($data: PersonCreateInput!) { createPerson(data: $data) { id } }',
    { data: twentyData(set) },
  );
  if (errors) throw new Error(JSON.stringify(errors));
  return data.createPerson.id;
};
const whole = 'to_jsonb(p) - \'searchVector\'';
const written = `jsonb_build_object('name', jsonb_build_object('first', p."nameFirstName", 'last', p."nameLastName"),
  'jobTitle', p."jobTitle", 'emails', jsonb_build_object('primary', p."emailsPrimaryEmail", 'additional', p."emailsAdditionalEmails"))`;
const taken = await create({
  name: { first: 'Taken', last: 'Person' },
  emails: { primary: 'taken@other.example', additional: ['also@other.example'] },
});
const gone = await create({
  name: { first: 'Gone', last: 'Person' },
  emails: { primary: 'gone@other.example', additional: [] },
});
await graphql(admin.token, 'mutation ($id: UUID!) { deletePerson(id: $id) { id } }', { id: gone });
const emails = (primary, additional) => ({ emails: { primary, additional } });
const cases = [
  ['only the name keeps the e-mails', () => ({ name: { first: 'Annie', last: 'Berg' } })],
  ['e-mails replace every address', () => emails('new@nordkraft.example', ['x@nordkraft.example', 'y@nordkraft.example'])],
  ['letter case and spaces', () => emails('  Anna.Case@Nordkraft.EXAMPLE ', [' X.Case@Nordkraft.example'])],
  ['no primary but additionals', () => emails(null, ['solo@nordkraft.example'])],
  ['an empty primary but additionals', () => emails('', ['solo.empty@nordkraft.example'])],
  ['duplicates inside one person', () => emails('dup@x.example', ['dup@x.example', 'other@x.example', 'other@x.example'])],
  ['duplicates in another letter case', () => emails('case@x.example', ['CASE@x.example'])],
  ['a primary another person has', () => emails('taken@other.example', [])],
  ['a primary another person has, in capitals', () => emails('TAKEN@other.example', [])],
  ['a primary a deleted person has', () => emails('gone@other.example', [])],
  ['a primary another person has as additional', () => emails('also@other.example', [])],
  ['an additional another person has as primary', () => emails('mine@x.example', ['taken@other.example'])],
  ['not an address', () => emails('not-an-email', [])],
  ['an empty additional', () => emails('z@x.example', ['', 'z2@x.example'])],
  ['no addresses', () => emails(null, [])],
  ['the same addresses again', (i) => emails(`anna.${i}@nordkraft.example`, [`anna.b.${i}@nordkraft.example`])],
  ['an upper-case primary and additional', () => emails('Anna.Upper@Nordkraft.EXAMPLE', ['B.Upper@Nordkraft.EXAMPLE'])],
  ['an additional with a space', () => emails('ok.space@x.example', ['bad one@x.example'])],
  ['an additional that is not an address', () => emails('ok.nope@x.example', ['nope'])],
  ['a quoted local part', () => emails('"q"@x.example', [])],
  ['two at signs', () => emails('a@b@x.example', [])],
  ['a local part of 65 characters', () => emails(`${'a'.repeat(65)}@x.example`, [])],
  ['a local part of 64 characters', () => emails(`${'b'.repeat(64)}@x.example`, [])],
  ['an address of 256 characters', () => emails(`c@${'d'.repeat(254)}`, [])],
  ['letters outside ASCII', () => emails('Åsa.Öberg@Exempel.SE', ['ÄNGEL@Exempel.SE'])],
  ['a primary of only spaces', () => emails('   ', [])],
  ['a name of only spaces', () => ({ name: { first: '   ', last: ' ' } })],
  ['a job title of only spaces', () => ({ jobTitle: '   ' })],
  ['a name with one part', () => ({ name: { first: 'Cher', last: '' } })],
  ['a name with spaces', () => ({ name: { first: '  Anna ', last: ' Berg  ' } })],
  ['an empty name', () => ({ name: { first: '', last: '' } })],
  ['no job title', () => ({ jobTitle: null })],
  ['a job title with spaces', () => ({ jobTitle: '  Säljare  ' })],
  ['an empty job title', () => ({ jobTitle: '' })],
];
const inputs = { others: [await stored(taken, whole), await stored(gone, whole)], cases: [] };
for (const [index, [name, make]] of cases.entries()) {
  const id = await create({
    name: { first: 'Anna', last: 'Berg' },
    jobTitle: 'VD',
    emails: { primary: `anna.${index}@nordkraft.example`, additional: [`anna.b.${index}@nordkraft.example`] },
  });
  const before = await stored(id, whole);
  const set = make(index);
  const { errors } = await attempt(
    'mutation ($id: UUID!, $data: PersonUpdateInput!) { updatePerson(id: $id, data: $data) { id } }',
    { id, data: twentyData(set) },
  );
  inputs.cases.push({
    name,
    before,
    set,
    twenty: errors
      ? { refused: errors[0].extensions?.code ?? null, message: errors[0].message }
      : { stored: await stored(id, written) },
  });
}
await database.end();
writeFileSync(join(dirname(process.argv[2]), 'inputs.json'), `${JSON.stringify(inputs, null, 2)}\n`);

const { turnRecordFilterIntoRecordGqlOperationFilter, convertViewFilterValueToString } = local('twenty-shared/utils');
const madeBy = async (token, data) => (await call('graphql', token, 'mutation ($data: [GadgetCreateInput!]!) { createGadgets(data: $data) { id } }', { data })).createGadgets;
const mailbox = (primaryEmail, additionalEmails) => ({ primaryEmail, additionalEmails });
await madeBy(admin.token, [
  { name: 'Alfa', size: 'SMALL', fits: ['SMALL'], active: true, weight: 1, checkedAt: '2001-01-01T00:00:00.000Z', remark: 'Blå låda',
    contactEmails: mailbox('alfa@exempel.se', ['Extra@Exempel.se']), stewardId: admin.member },
  { name: 'Beta', size: 'LARGE', fits: ['SMALL', 'LARGE'], active: false, weight: 5, checkedAt: '2201-01-01T00:00:00.000Z', remark: '' },
  { name: 'Gamma', fits: [], active: true, weight: 10, contactEmails: mailbox('', []), stewardId: blind.member },
]);
await madeBy(live.token, [
  { name: 'Delta', size: 'SMALL', checkedAt: '2050-06-01T00:00:00.000Z', remark: 'Röd', contactEmails: mailbox('', ['delta@exempel.se']) },
  { name: 'Epsilon', size: 'LARGE', fits: ['LARGE'], weight: 4.5, checkedAt: '2050-05-31T23:59:59.000Z', stewardId: admin.member },
]);

const made = async (name, plural, data) =>
  (await call('graphql', admin.token, `mutation ($data: [${name}CreateInput!]!) { create${plural}(data: $data) { id } }`, { data }))[`create${plural}`];
const dropped = (name, id) => call('graphql', admin.token, `mutation ($id: UUID!) { delete${name}(id: $id) { id } }`, { id });
const goalCompanies = await made('Company', 'Companies', [...'1234567'].map((n) => ({ name: `Mål ${n} AB` })).concat([{ name: 'Borta AB' }]));
const [goalDeal] = await made('Opportunity', 'Opportunities', [{ name: 'Affär Mål' }]);
const [gadgetA, gadgetB] = (await call('graphql', admin.token, '{ gadgets(first: 2, orderBy: { name: AscNullsFirst }) { edges { node { id } } } }')).gadgets.edges.map((e) => e.node);
const [noteMixed, noteCrowded, noteGone] = await made('Note', 'Notes', [{ title: 'Scope: blandad' }, { title: 'Scope: trängsel' }, { title: 'Scope: borttagen' }]);
const [taskMixed] = await made('Task', 'Tasks', [{ title: 'Scope: uppgift' }]);
await made('NoteTarget', 'NoteTargets', [
  { noteId: noteMixed.id, targetCompanyId: goalCompanies[0].id }, { noteId: noteMixed.id, targetOpportunityId: goalDeal.id },
  { noteId: noteMixed.id, targetGadgetId: gadgetA.id },
  ...goalCompanies.slice(0, 7).map((goal) => ({ noteId: noteCrowded.id, targetCompanyId: goal.id })),
  { noteId: noteGone.id, targetCompanyId: goalCompanies[1].id }, { noteId: noteGone.id, targetCompanyId: goalCompanies[7].id },
]);
const [noteGoneTarget] = await made('NoteTarget', 'NoteTargets', [{ noteId: noteGone.id, targetGadgetId: gadgetB.id }]);
await made('TaskTarget', 'TaskTargets', [{ taskId: taskMixed.id, targetCompanyId: goalCompanies[2].id }, { taskId: taskMixed.id, targetGadgetId: gadgetB.id }]);
await dropped('NoteTarget', noteGoneTarget.id);
await dropped('Company', goalCompanies[7].id);
const farFields = 'targetOpportunity { id } targetGadget { id } targetPerson { id } targetScopeProbe { id }';
const junctionCases = [];
for (const [who, token, far] of [['admin', admin.token, `targetCompany { id } ${farFields}`], ['companyless', companyless.token, farFields]]) {
  for (const [object, plural, field, ids] of [['note', 'notes', 'noteTargets', [noteMixed, noteCrowded, noteGone]], ['task', 'tasks', 'taskTargets', [taskMixed]]]) {
    const answer = await call('graphql', token, `query ($ids: [UUID!]) { ${plural}(filter: { id: { in: $ids } }) { edges { node { id ${field} { edges { node { ${far} } } } } } } }`, { ids: ids.map((one) => one.id) });
    for (const { node } of answer[plural].edges) {
      const targets = node[field].edges.flatMap(({ node: join }) =>
        Object.entries(join).filter(([, value]) => value).map(([key, value]) => ({ object: key[6].toLowerCase() + key.slice(7), id: value.id })));
      junctionCases.push({ who, object, id: node.id, field, far: targets.sort((a, b) => a.id.localeCompare(b.id)) });
    }
  }
}
writeFileSync(join(dirname(process.argv[2]), 'junctions.json'), `${JSON.stringify(junctionCases, null, 2)}\n`);
const me = { isCurrentWorkspaceMemberSelected: true, selectedRecordIds: [] };
const filterCases = [
  ['select is', 'size', 'IS', '["SMALL"]'], ['select is or empty', 'size', 'IS', '["LARGE",""]'],
  ['relation is me', 'steward', 'IS', JSON.stringify(me)], ['relation is empty', 'steward', 'IS_EMPTY', ''],
  ['multi-select contains', 'fits', 'CONTAINS', '["LARGE"]'], ['select is not', 'size', 'IS_NOT', '["LARGE"]'],
  ['date in past', 'checkedAt', 'IS_IN_PAST', ''], ['text not empty', 'remark', 'IS_NOT_EMPTY', ''],
  ['number at least', 'weight', 'GREATER_THAN_OR_EQUAL', '4.5'], ['date empty', 'checkedAt', 'IS_EMPTY', ''],
  ['boolean is', 'active', 'IS', 'true'], ['multi-select does not contain', 'fits', 'DOES_NOT_CONTAIN', '["SMALL"]'],
  ['e-mails contain', 'contactEmails', 'CONTAINS', 'Exempel'], ['actor source is', 'createdBy', 'IS', '["API"]', 'source'],
  ['actor is me', 'createdBy', 'IS', JSON.stringify(me), 'workspaceMemberId'], ['select empty', 'size', 'IS_EMPTY', ''],
  ['date not empty', 'checkedAt', 'IS_NOT_EMPTY', ''], ['date after', 'checkedAt', 'IS_AFTER', '2050-06-01T00:00:00.000Z'],
  ['e-mails not empty', 'contactEmails', 'IS_NOT_EMPTY', ''], ['text contains', 'remark', 'CONTAINS', 'RÖD'],
  ['multi-select not empty', 'fits', 'IS_NOT_EMPTY', ''], ['an empty value is dropped', 'size', 'IS', '[]'],
  ['multi-select contains the empty option', 'fits', 'CONTAINS', '[""]'],
];
const { objects: gadgetObjects } = await metadata(
  `{ objects(paging: { first: 200 }) { edges { node { id nameSingular fields(paging: { first: 200 }) { edges { node { id name type label } } } } } } }`,
);
const gadgetObject = gadgetObjects.edges.find((edge) => edge.node.nameSingular === 'gadget').node;
const fieldById = new Map(gadgetObject.fields.edges.map((edge) => [edge.node.id, edge.node]));
const filters = [];
for (const [name, fieldName, operand, value, subFieldName] of filterCases) {
  const { createView: view } = await settled(() => metadata('mutation ($input: CreateViewInput!) { createView(input: $input) { id } }', {
    input: { name: `Filter: ${name}`, objectMetadataId: gadgetObject.id, type: 'TABLE', icon: 'IconFilter' },
  }));
  const fieldMetadataId = gadgetObject.fields.edges.find((edge) => edge.node.name === fieldName).node.id;
  await settled(() => metadata('mutation ($input: CreateViewFilterInput!) { createViewFilter(input: $input) { id } }', {
    input: { viewId: view.id, fieldMetadataId, operand, value, ...(subFieldName ? { subFieldName } : {}) },
  }));
  const { getViews } = await metadata('query ($id: String) { getViews(objectMetadataId: $id) { id viewFilters { fieldMetadataId operand value subFieldName } } }', { id: gadgetObject.id });
  const [stored] = getViews.find((one) => one.id === view.id).viewFilters;
  const filter = turnRecordFilterIntoRecordGqlOperationFilter({
    recordFilter: { ...stored, value: convertViewFilterValueToString(stored.value) },
    fieldMetadataItemById: fieldById,
    filterValueDependencies: { currentWorkspaceMemberId: admin.member, timeZone: 'UTC' },
  });
  const { gadgets } = await call('graphql', admin.token, 'query ($filter: GadgetFilterInput) { gadgets(filter: $filter, first: 200) { edges { node { id } } } }', { filter: filter ?? {} });
  filters.push({
    name,
    filter: { field: fieldName, operand: stored.operand, value: stored.value, ...(stored.subFieldName ? { subFieldName: stored.subFieldName } : {}) },
    ids: gadgets.edges.map((edge) => edge.node.id).sort(),
  });
}
writeFileSync(join(dirname(process.argv[2]), 'filters.json'), `${JSON.stringify(filters, null, 2)}\n`);

writeFileSync(
  process.argv[2],
  `${JSON.stringify({ admin, blind, masked, untitled, companyless, frozen, titleLocked, key: live, revoked, writes }, null, 2)}\n`,
);

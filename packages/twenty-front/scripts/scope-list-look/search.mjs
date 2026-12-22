import assert from 'node:assert/strict';
import { join } from 'node:path';
import { request } from 'playwright';

const restricted = async (metadata, person) => {
  const { createOneRole } = await metadata(`mutation {
    createOneRole(createRoleInput: { label: "No email search", canReadAllObjectRecords: true, canBeAssignedToApiKeys: true }) { id }
  }`);
  const roleId = createOneRole.id;
  const { id: field } = person.fields.edges.find(
    ({ node }) => node.name === 'emails',
  ).node;
  await metadata(
    `mutation ($roleId: UUID!, $object: UUID!, $field: UUID!) {
      upsertFieldPermissions(upsertFieldPermissionsInput: { roleId: $roleId, fieldPermissions: [{
        objectMetadataId: $object, fieldMetadataId: $field, canReadFieldValue: false, canUpdateFieldValue: false
      }] }) { fieldMetadataId }
    }`,
    { roleId, object: person.id, field },
  );
  const expiresAt = new Date(Date.now() + 3600000).toISOString();
  const {
    createApiKey: { id },
  } = await metadata(
    'mutation ($input: CreateApiKeyInput!) { createApiKey(input: $input) { id } }',
    { input: { name: 'Search check', expiresAt, roleId } },
  );
  const {
    generateApiKeyToken: { token },
  } = await metadata(
    'mutation ($id: UUID!, $expiresAt: String!) { generateApiKeyToken(apiKeyId: $id, expiresAt: $expiresAt) { token } }',
    { id, expiresAt },
  );
  return request.newContext({
    extraHTTPHeaders: { authorization: `Bearer ${token}` },
  });
};

export const checkSearch = async ({
  context,
  graphql,
  metadata,
  origin,
  views,
  out,
}) => {
  const { turnAnyFieldFilterIntoRecordGqlFilter } =
    await import('twenty-shared/utils');
  const { objects } = await metadata(
    '{ objects(paging:{first:200}) { edges {node {id nameSingular fields(paging:{first:300}) {edges {node {id name type options isActive}}}}}}}',
  );
  const object = (name) =>
    objects.edges.find(({ node }) => node.nameSingular === name).node;
  const { createCompany } = await graphql(
    'mutation { createCompany(data: { name: "Zorviku" }) { id } }',
  );
  const email = 'velori@zorvalo.example';
  const {
    createPeople: [person, decoy],
  } = await graphql(
    'mutation ($data: [PersonCreateInput!]!) { createPeople(data: $data) { id } }',
    {
      data: [
        {
          name: { firstName: 'Fenqua' },
          jobTitle: 'Sales coordinator',
          companyId: createCompany.id,
          emails: { primaryEmail: email },
          phones: {
            primaryPhoneNumber: '709842673',
            primaryPhoneCallingCode: '+46',
            primaryPhoneCountryCode: 'SE',
          },
          linkedinLink: {
            primaryLinkLabel: 'MålvärdeÖ Tal%rik Tal_rik',
            primaryLinkUrl: 'https://velori.example',
          },
        },
        {
          name: { firstName: 'Zeliku', lastName: 'Torva' },
          jobTitle: 'TalXrik',
        },
      ],
    },
  );
  const { createNote } = await graphql(
    'mutation ($data: NoteCreateInput!) { createNote(data: $data) { id } }',
    {
      data: {
        title: 'Velnira',
        bodyV2: {
          markdown: 'First line\n' + 'Long passage. '.repeat(60) + 'Fjortala.',
        },
      },
    },
  );
  const scope = async (client, object, search) => {
    const response = await client.post(`${origin}/scope/api/records.search`, {
      headers: { origin },
      data: { object, search },
    });
    assert.equal(response.status(), 200);
    return response;
  };
  const noEmail = await restricted(metadata, object('person'));
  const check = async (search, field, client = context.request) => {
    const note = field === 'bodyV2';
    const name = note ? 'note' : 'person';
    const query = async (query, variables) => {
      const result = await (
        await client.post(`${origin}/graphql`, {
          headers: { origin },
          data: { query, variables },
        })
      ).json();
      assert.equal(result.errors, undefined);
      return result.data;
    };
    const fields = object(name)
      .fields.edges.map(({ node }) => node)
      .filter(
        (item) =>
          item.isActive && !(client === noEmail && item.name === 'emails'),
      );
    const companies = note
      ? []
      : (
          await query(
            'query ($text: String!) { companies(first: 100, filter: {name: {ilike: $text}}) { edges { node { id } } } }',
            { text: `%${search}%` },
          )
        ).companies.edges;
    const { recordGqlOperationFilter: filter } =
      turnAnyFieldFilterIntoRecordGqlFilter({
        fields,
        filterValue: search,
        relatedRecordFilters: companies.length
          ? [{ companyId: { in: companies.map(({ node }) => node.id) } }]
          : [],
      });
    const table = await query(
      note
        ? 'query ($filter: NoteFilterInput!) { records: notes(filter: $filter) { edges { node { id } } } }'
        : 'query ($filter: PersonFilterInput!) { records: people(filter: $filter) { edges { node { id } } } }',
      { filter },
    );
    const ids = table.records.edges.map(({ node }) => node.id).sort();
    const { matches } = await (await scope(client, name, search)).json();
    const expected =
      client === noEmail && field === 'emails'
        ? []
        : [note ? createNote.id : person.id];
    assert.deepEqual(
      matches.map((hit) => hit.id),
      expected,
      search,
    );
    if (matches.length) {
      assert.equal(matches[0].field, field);
      assert.ok(
        matches[0].snippet.toLowerCase().includes(search.toLowerCase()),
      );
      assert.ok(matches[0].snippet.length <= 64);
    }
    assert.deepEqual(
      ids,
      note
        ? []
        : search.startsWith('Tal')
          ? [...expected, decoy.id].sort()
          : expected,
      search,
    );
  };
  try {
    await check('Fenqua', 'name');
    await check('velori.example', 'linkedinLink');
    await check(email, 'emails');
    await check('709842673', 'phones');
    await check('Zorviku', 'company');
    await check('Fjortala', 'bodyV2');
    await check('fEnQuA', 'name');
    await check('MÅLVÄRDEö', 'linkedinLink');
    await check('Tal%rik', 'linkedinLink');
    await check('Tal_rik', 'linkedinLink');
    await check('Fenqua', 'name', noEmail);
    await check(email, 'emails', noEmail);
  } finally {
    await noEmail.dispose();
  }

  console.log(
    'Search IDs agree with the table apart from deep note text and literal % and _. Denied email found by neither.',
  );
  const times = [];
  for (let i = 0; i < 35; i++) {
    const search = ['Fjortala', 'a', '%', 'incidental', 'passage'][i % 5];
    const start = performance.now();
    await (await scope(context.request, 'note', search)).body();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  console.log(
    `35 searches of Notes, median ${times[17].toFixed(1)} ms, worst ${times.at(-1).toFixed(1)} ms.`,
  );

  const page = await context.newPage();
  const { viewId } = views.find(({ key }) => key === 'people-narrow');
  await page.route('**/*', (route) =>
    route.request().url().startsWith(origin) ? route.continue() : route.abort(),
  );
  await page.goto(`${origin}/objects/people?viewId=${viewId}&list=scope`);
  const rows = page.locator('[data-scope-list-row]');
  await rows.first().waitFor();
  const input = page.getByPlaceholder('Search', { exact: true });
  const search = async (text) => {
    await input.fill(text);
    await input.blur();
  };
  const empty = page.getByText('No results', { exact: true });
  const url = '**/scope/api/records.search';
  const intercept = (handler) => page.route(url, handler, { times: 1 });
  const pending = Promise.withResolvers();
  await intercept(async (route) => {
    await pending.promise;
    await route.continue();
  });
  await search(email);
  await page.getByText('Loading records', { exact: true }).waitFor();
  assert.equal(await empty.count(), 0);
  pending.resolve();
  const label = rows.getByText('Emails', { exact: true });
  await label.waitFor();
  const header = await page.locator('[data-scope-list-header]').boundingBox();
  const clip = { x: header.x - 10, y: header.y - 36, width: 436, height: 128 };
  await page.screenshot({ path: join(out, 'match.png'), clip });
  await label.hover();
  await page.getByRole('tooltip').getByText(email).waitFor();
  await page.screenshot({ path: join(out, 'match-hover.png'), clip });
  await page.getByText('Select', { exact: true }).click();
  await page.getByLabel('Select all rows').click();
  await rows.locator('[aria-checked="true"]').waitFor();
  const held = Promise.withResolvers();
  await intercept((route) => held.resolve(route));
  await Promise.all([page.waitForRequest(url), search('709842673')]);
  const stale = await held.promise;
  const aborted = page.waitForEvent(
    'requestfailed',
    (request) => request === stale.request(),
  );
  const phone = '708612434';
  await search(phone);
  await empty.waitFor();
  await stale.continue();
  await aborted;
  assert.equal(await rows.count(), 0);

  const poll = () =>
    page.evaluate(() => window.dispatchEvent(new Event('focus')));
  const { createPerson } = await graphql(
    'mutation ($phone: String!) { createPerson(data: { name: { firstName: "Velqua" }, phones: { primaryPhoneNumber: $phone, primaryPhoneCallingCode: "+46", primaryPhoneCountryCode: "SE" } }) { id } }',
    { phone },
  );
  await poll();
  const created = page.locator(`[data-scope-list-row="${createPerson.id}"]`);
  await created.getByText('Phones', { exact: true }).waitFor();
  const refresh = Promise.withResolvers();
  await intercept(async (route) => {
    await refresh.promise;
    await route.continue();
  });
  await Promise.all([
    page.waitForRequest(url),
    graphql(
      'mutation ($id: UUID!) { updatePerson(id: $id, data: { phones: { primaryPhoneNumber: "708612435", primaryPhoneCallingCode: "+46", primaryPhoneCountryCode: "SE" } }) { id } }',
      { id: createPerson.id },
    ).then(poll),
  ]);
  assert.ok(await created.isVisible());
  assert.ok(await page.getByLabel('Select all rows').isDisabled());
  refresh.resolve();
  await empty.waitFor();
  console.log(
    'The hidden phone matched after creation and stayed visible until the edit was checked.',
  );

  await intercept((route) => route.fulfill({ status: 503 }));
  await search('Fenqua');
  await page.getByText('Search incomplete', { exact: true }).waitFor();
  assert.equal(await rows.count(), 1);
  assert.equal(
    await rows.first().getAttribute('data-scope-list-row'),
    person.id,
  );
  assert.equal(await rows.locator('[aria-checked="true"]').count(), 0);

  await intercept(() => {});
  await search(email);
  await page.getByText('Loading records', { exact: true }).waitFor();
  await page.getByText('Search incomplete', { exact: true }).waitFor();
  assert.equal(await empty.count(), 0);
  await page.close();
  console.log(
    'The hidden field explains the hit. A changed search aborts the old request and drops its tick. A failure or timeout leaves the search incomplete.',
  );
};

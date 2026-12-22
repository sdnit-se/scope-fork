import assert from 'node:assert/strict';

const checkPagedSelection = async (page, graphql, url) => {
  const peopleIds = async () => {
    const { people } = await graphql(
      '{ people(first: 2000) { totalCount edges { node { id } } } }',
    );
    assert.equal(people.edges.length, people.totalCount);
    return people.edges.map(({ node }) => node.id).sort();
  };
  const before = await peopleIds();
  const count = (value) => value.toLocaleString('en-US');
  const header = page.getByLabel('Select all rows');
  const boxes = page.getByLabel('Select row', { exact: true });
  const ticked = page.locator('[aria-label="Select row"][aria-checked="true"]');
  const clearMixed = async () => {
    await boxes.nth(1).click();
    assert.equal(await header.getAttribute('aria-checked'), 'mixed');
    await header.click();
    assert.equal(await ticked.count(), 0);
  };
  await page.goto(url + 'table');
  await page.getByTestId('editable-cell-display-mode').first().waitFor();
  await page.getByText('Select', { exact: true }).click();
  await clearMixed();

  const hold = Promise.withResolvers();
  const path = '**/scope/api/records.find';
  const isNext = (request) =>
    request.url().endsWith('/scope/api/records.find') &&
    request.postDataJSON().after;
  await page.route(path, async (route) => {
    if (isNext(route.request())) await hold.promise;
    await route.fallback();
  });
  const rows = page.locator('[data-scope-list-row]');
  try {
    await Promise.all([page.waitForRequest(isNext), page.goto(url + 'scope')]);
    await rows.first().waitFor();
    await page.keyboard.press('Control+a');
    assert.equal(await ticked.count(), 0);
    await page.getByText('Select', { exact: true }).click();
    assert.ok(await header.isDisabled());
    await header.click({ force: true });
    assert.equal(await ticked.count(), 0);
    await clearMixed();
  } finally {
    hold.resolve();
    await page.unroute(path);
  }

  await page.getByText(`· ${count(before.length)}`, { exact: true }).waitFor();
  await header.click();
  await page
    .getByText(`${count(before.length)} selected`, { exact: true })
    .waitFor();
  await header.click();
  await boxes.first().click();
  await boxes.nth(2).click();
  const selected = await rows
    .filter({ has: ticked })
    .evaluateAll((elements) => elements.map((row) => row.dataset.scopeListRow));
  assert.equal(selected.length, 2);
  await page.getByTestId('page-header-side-panel-button').click();
  await page.getByText('Delete People', { exact: true }).click();
  await page
    .getByText(`· ${count(before.length - 2)}`, { exact: true })
    .waitFor();
  assert.deepEqual(
    await peopleIds(),
    before.filter((id) => !selected.includes(id)),
  );
};

export const checkSelection = async ({ context, graphql, origin, views }) => {
  const view = views.find(({ key }) => key === 'companies-narrow');
  const { createCompanies } = await graphql(
    'mutation ($data: [CompanyCreateInput!]!) { createCompanies(data: $data) { id name } }',
    {
      data: [
        { name: 'Quavela One' },
        { name: 'Quavela Two' },
        { name: 'Zelmora', address: { addressCity: 'Quavela' } },
      ],
    },
  );
  const companyCount = async () =>
    (await graphql('{ companies(first: 1) { totalCount } }')).companies
      .totalCount;
  const before = await companyCount();
  const page = await context.newPage();
  await page.route('**/*', (route) =>
    route.request().url().startsWith(origin) ? route.continue() : route.abort(),
  );
  const search = async (mode) => {
    await page.goto(
      `${origin}/objects/companies?viewId=${view.viewId}&list=${mode}`,
    );
    const selector =
      mode === 'table' ? '[data-testid^="row-id-"]' : '[data-scope-list-row]';
    await page.locator(selector).first().waitFor();
    if (mode === 'scope') await viewCount(before.toLocaleString('en-US'));
    const input = page.getByPlaceholder('Search', { exact: true });
    await input.fill('Quavela');
    await input.blur();
  };
  const viewCount = (count) =>
    page.getByText(`· ${count}`, { exact: true }).waitFor();
  await search('table');
  await page.waitForFunction(
    () => document.querySelectorAll('[data-testid^="row-id-"]').length === 3,
  );
  await viewCount(3);
  for (const { id } of createCompanies) {
    await page.getByTestId(`row-id-${id}`).waitFor();
  }
  const pending = Promise.withResolvers();
  await page.route(
    '**/scope/api/records.search',
    async (route) => {
      const response = await route.fetch();
      await pending.promise;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await search('scope');
  const rows = page.locator('[data-scope-list-row]');
  await rows.nth(2).waitFor({ state: 'detached' });
  await rows.filter({ hasText: 'Quavela One' }).waitFor();
  assert.equal(await rows.count(), 2);
  assert.equal(await rows.filter({ hasText: 'Quavela Two' }).count(), 1);
  await viewCount(2);
  await page.keyboard.press('Control+a');
  assert.equal(await rows.locator('[aria-checked="true"]').count(), 0);
  await page.getByText('Select', { exact: true }).click();
  const header = page.getByLabel('Select all rows');
  assert.ok(await header.isDisabled());
  await header.click({ force: true });
  assert.equal(await rows.locator('[aria-checked="true"]').count(), 0);
  const boxes = page.getByLabel('Select row', { exact: true });
  await boxes.first().click();
  await boxes.nth(1).click();
  await page.getByText('2 selected', { exact: true }).waitFor();
  assert.equal(await rows.locator('[aria-checked="true"]').count(), 2);
  pending.resolve();
  const late = rows.filter({ hasText: 'Zelmora' });
  await late.getByText('Address', { exact: true }).waitFor();
  await viewCount(3);
  assert.equal(await late.locator('[aria-checked="true"]').count(), 0);
  assert.equal(await rows.locator('[aria-checked="true"]').count(), 2);
  await page.getByTestId('page-header-side-panel-button').click();
  await page.getByText('Delete Companies', { exact: true }).click();
  await rows.nth(1).waitFor({ state: 'detached', timeout: 4500 });
  await page
    .getByText('2 selected', { exact: true })
    .waitFor({ state: 'detached' });
  await viewCount(1);
  await late.waitFor();
  const { companies } = await graphql(
    'query ($filter: CompanyFilterInput!) { companies(filter: $filter) { edges { node { name } } } }',
    { filter: { id: { in: createCompanies.map(({ id }) => id) } } },
  );
  assert.equal(await companyCount(), before - 2);
  assert.deepEqual(
    companies.edges.map(({ node }) => node.name),
    ['Zelmora'],
  );
  console.log(
    'Select All waited for search. Only the two individual ticks were deleted. The late address match survived.',
  );
  const panel = views.find(({ key }) => key === 'people-narrow');
  const panelPath = `/objects/people?viewId=${panel.viewId}&list=scope`;
  const firstRow = async (object) => {
    const response = await page.waitForResponse(
      (response) =>
        response.url().endsWith('/scope/api/records.find') &&
        response.request().postDataJSON().object === object,
    );
    const { rows } = await response.json();
    return page.locator(`[data-scope-list-row="${rows[0].id}"]`);
  };
  const [company, person] = await Promise.all([
    firstRow('company'),
    firstRow('person'),
    page.goto(
      `${origin}/objects/companies?viewId=${view.viewId}&list=scope&panel=${encodeURIComponent(panelPath)}`,
    ),
  ]);
  await company.waitFor();
  await person.waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('x');
  await person.locator('[aria-checked="true"]').waitFor();
  assert.equal(await company.locator('[aria-checked="true"]').count(), 0);
  await page.keyboard.press('x');
  await person.locator('[aria-checked="true"]').waitFor({ state: 'detached' });
  await person.locator(':scope > div').nth(2).click();
  const editor = page.getByPlaceholder('Job Title', { exact: true });
  await editor.waitFor();
  await editor.press('Escape');
  await editor.waitFor({ state: 'detached' });
  await page.keyboard.press('Control+a');
  await person.locator('[aria-checked="true"]').waitFor();
  assert.equal(await company.locator('[aria-checked="true"]').count(), 0);
  console.log(
    'After a side-panel edit, Select All ticked only the panel list.',
  );
  await checkPagedSelection(
    page,
    graphql,
    `${origin}/objects/people?viewId=${panel.viewId}&list=`,
  );
  await page.close();
};

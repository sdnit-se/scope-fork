import assert from 'node:assert/strict';

export const checkSorts = async ({ context, metadata, origin, views }) => {
  const { getViews } = await metadata(
    '{ getViews { id viewFields { position fieldMetadataId } } }',
  );
  const view = (key) => views.find((item) => item.key === key);
  const addSort = async (key, position, subFieldName) => {
    const { viewId } = view(key);
    const { fieldMetadataId } = getViews
      .find(({ id }) => id === viewId)
      .viewFields.find((field) => field.position === position);
    await metadata(
      'mutation ($input: CreateViewSortInput!) { createViewSort(input: $input) { id } }',
      { input: { viewId, fieldMetadataId, direction: 'ASC', subFieldName } },
    );
  };
  const open = async (key) => {
    const fresh = await context
      .browser()
      .newContext({ storageState: await context.storageState() });
    const page = await fresh.newPage();
    await page.route('**/*', (route) =>
      route.request().url().startsWith(origin)
        ? route.continue()
        : route.abort(),
    );
    const { plural, viewId } = view(key);
    await page.goto(`${origin}/objects/${plural}?viewId=${viewId}&list=scope`);
    return page;
  };
  const projects = 'projects-sum';
  await addSort(projects, 0);
  const page = await open(projects);
  const first = page.locator('[data-scope-list-row]').first();
  const firstId = () => first.getAttribute('data-scope-list-row');
  const name = page.locator('[data-scope-list-header] > div').first();
  await name.locator('svg').nth(1).waitFor();
  const ascending = await firstId();
  await name.getByText('Name').click();
  const descending = await firstId();
  assert.notEqual(descending, ascending);
  const update = page.getByRole('button', { name: 'Update view', exact: true });
  await update.click();
  await update.waitFor({ state: 'hidden' });
  await page.reload();
  assert.equal(await firstId(), descending);
  await page.context().close();

  await addSort(projects, 1);
  await addSort('people', 0, 'lastName');
  for (const key of [projects, 'people']) {
    const fallback = await open(key);
    await fallback.getByTestId('editable-cell-display-mode').first().waitFor();
    assert.equal(await fallback.locator('[data-scope-list-row]').count(), 0);
    await fallback.context().close();
  }
};

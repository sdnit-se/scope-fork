import assert from 'node:assert/strict';
import { signIn } from './seed.mjs';

const localPage = async (context, origin) => {
  const page = await context.newPage();
  await page.route('**/*', (route) => {
    return route.request().url().startsWith(origin)
      ? route.continue()
      : route.abort();
  });
  return page;
};

export const checkListChoice = async ({ context, origin, views }) => {
  const page = await localPage(context, origin);
  const url = (key) => {
    const { plural, viewId } = views.find((view) => view.key === key);
    return `${origin}/objects/${plural}?viewId=${viewId}`;
  };
  const choice = () =>
    page.evaluate(() => localStorage.getItem('twenty-scope-list'));
  const list = page.locator('[data-scope-list-row]').first();
  const table = page
    .locator('[data-testid^="row-id-"]')
    .getByTestId('editable-cell-display-mode')
    .first();

  await page.goto(url('projects-b'));
  await list.waitFor();
  assert.equal(await choice(), null);

  await page.goto(url('projects-b') + '&list=table');
  await table.waitFor();
  assert.equal(await choice(), 'table');
  await page.goto(url('projects-b'));
  await table.waitFor();
  await page.reload();
  await table.waitFor();
  await page.goto(url('people-narrow'));
  await table.waitFor();
  assert.equal(await list.count(), 0);

  await page.goto(url('people-narrow') + '&list=scope');
  await list.waitFor();
  assert.equal(await choice(), 'on');

  await page.goto(url('projects-no-columns'));
  const tableWrapper = page.locator(
    '[id^="scroll-wrapper-record-table-scroll-"]',
  );
  await tableWrapper.or(list).waitFor();
  assert.equal(await tableWrapper.count(), 1);
  assert.equal(await list.count(), 0);
  await page.close();
};

export const checkKeyboard = async ({ context, graphql, origin, views }) => {
  const page = await localPage(context, origin);
  const updates = [];
  page.on('request', (request) => {
    if (/mutation UpdateOne(Person|Project|Company)/.test(request.postData())) {
      updates.push(request.postDataJSON().variables);
    }
  });
  const rows = page.locator('[data-scope-list-row]');
  const tableRows = page.locator('[data-testid^="row-id-"]');
  const loadedTableRows = tableRows.filter({
    has: page.getByTestId('editable-cell-display-mode'),
  });
  const open = async (key, mode = 'scope') => {
    const { viewId, plural } = views.find((view) => view.key === key);
    await page.goto(
      `${origin}/objects/${plural}?viewId=${viewId}&list=${mode}`,
    );
    await (mode === 'scope' ? rows.first() : loadedTableRows.nth(2)).waitFor();
    reads.length = 0;
  };
  const press = async (...keys) => {
    for (const key of keys) await page.keyboard.press(key);
  };
  const paint = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
  const focused = page.locator('[data-scope-focus]');
  const at = async (row, column) => {
    const target = rows.nth(row);
    const cell =
      column === undefined
        ? target
        : target.locator(':scope > div').nth(column);
    assert.equal(await cell.getAttribute('data-scope-focus'), '');
  };
  const editor = page.getByPlaceholder('Job Title', { exact: true });
  const ticked = rows.locator('[aria-checked="true"]');
  const editing = page.getByTestId('editable-cell-edit-mode-container');
  const scroller = rows.first().locator('../..');
  const poll = () =>
    page.evaluate(() => window.dispatchEvent(new Event('focus')));
  const reads = [];
  let hold;
  const isRead = (request) =>
    /query FindOne(Person|Project|Company)\b/.test(request.postData());
  await page.route('**/graphql', async (route) => {
    if (isRead(route.request())) {
      reads.push(route.request());
      await hold?.promise;
    }
    await route.fallback();
  });
  const finishReads = async () => {
    await Promise.all(
      reads.map(async (request) => (await request.response())?.finished()),
    );
    await paint();
  };
  const firstId = () => rows.first().getAttribute('data-scope-list-row');
  const moveToColumn = (column) =>
    press('ArrowDown', 'Enter', ...Array(column).fill('ArrowRight'));
  const focus = async (column) => {
    await moveToColumn(column);
    await at(0, column);
  };
  const edit = async (column) => {
    await moveToColumn(column);
    await press('Enter');
    await editing.waitFor();
  };
  const cell = (column) => rows.first().locator(':scope > div').nth(column);

  const focusColumn = async (view, column) => {
    await open(view);
    await focus(column);
  };
  const checkNoEdit = async () => {
    await paint();
    await finishReads();
    assert.deepEqual(updates, []);
    assert.equal(await editing.count(), 0);
  };
  const duringRead = async (start, keys) => {
    hold = Promise.withResolvers();
    await start();
    const request = reads.at(-1) ?? (await page.waitForRequest(isRead));
    await keys();
    hold.resolve();
    hold = undefined;
    await (await request.response())?.finished();
    await paint();
  };

  const change = async (data) => {
    await graphql(
      'mutation ($id: UUID!, $data: PersonUpdateInput!) { updatePerson(id:$id,data:$data) { id } }',
      { id: await firstId(), data },
    );
    await poll();
  };

  let links;
  for (const mode of ['table', 'scope']) {
    await open('people', mode);
    const records = mode === 'table' ? tableRows : rows;
    const link = (prefix) => records.locator(`a[href^="${prefix}"]`).first();
    const destinations = await Promise.all(
      ['mailto:', 'tel:', 'https://social.example/'].map((prefix) =>
        link(prefix).getAttribute('href'),
      ),
    );
    if (mode === 'table') links = destinations;
    else assert.deepEqual(destinations, links);
    await link('mailto:').evaluate((anchor) => anchor.click());
    await page.getByText('New Email', { exact: true }).waitFor();
    assert.equal(await editing.count(), 0);
  }

  await open('people-narrow', 'table');
  for (let index = 0; index < 3; index++) {
    await press('ArrowDown');
    await tableRows
      .nth(index)
      .and(page.locator('[data-focused="true"]'))
      .waitFor();
    if (index === 0) {
      await page.keyboard.down('x');
      await tableRows.first().locator('[aria-checked="true"]').waitFor();
    }
  }
  await press('Shift');
  await page.keyboard.up('x');
  await paint();
  assert.deepEqual(
    await tableRows.evaluateAll((elements) =>
      elements.flatMap((row, index) =>
        row.querySelector('[aria-checked="true"]') ? [index + 1] : [],
      ),
    ),
    [1, 3],
  );

  await open('projects-a');
  await graphql(
    'mutation ($id: UUID!) { updateProject(id:$id,data:{budget:{amountMicros:null,currencyCode:null}}) { id } }',
    { id: await firstId() },
  );
  for (const mode of ['table', 'scope']) {
    await open('projects-a', mode);
    await edit(2);
    assert.equal(await page.getByPlaceholder('Currency').inputValue(), '');
    await press('Tab');
    await editing.waitFor({ state: 'detached' });
    await checkNoEdit();
  }

  await open('projects-b');
  const projectId = await firstId();
  await graphql(
    'mutation ($id: UUID!) { updateProject(id:$id,data:{headcount:27,keywords:["alpha"]}) {id} }',
    { id: projectId },
  );
  await open('projects-b');
  await cell(3).click();
  await editing.waitFor();
  assert.doesNotMatch(reads[0].postDataJSON().query, /headcount/);
  await press('Escape', 'Escape', 'Escape');
  await page.evaluate(
    (id) => {
      const url = new URL(location.href);
      url.searchParams.set('viewId', id);
      history.pushState({}, '', url);
      window.dispatchEvent(new PopStateEvent('popstate'));
    },
    views.find((view) => view.key === 'projects-a').viewId,
  );
  await cell(4).getByText('27', { exact: true }).waitFor();
  await focus(4);
  await press('Enter');
  const headcount = await page.getByPlaceholder('Headcount').inputValue();
  await press('Enter');
  await paint();
  assert.deepEqual(updates, []);
  assert.equal(headcount, '27');
  assert.match(reads.at(-1).postDataJSON().query, /headcount/);

  for (const mode of ['table', 'scope']) {
    const cancel = async () => {
      await press('Escape');
      await editing.waitFor({ state: 'detached' });
      await checkNoEdit();
    };
    await open('people-narrow', mode);
    await edit(2);
    const original = await editor.inputValue();
    await editor.fill('Discard this');
    await cancel();
    await press('Enter');
    assert.equal(await editor.inputValue(), original);
    await cancel();

    await open('projects-a', mode);
    await edit(6);
    await page.getByPlaceholder('Search', { exact: true }).last().waitFor();
    await page.getByText('Alpha', { exact: true }).last().click();
    await cancel();
  }

  await open('people-narrow');
  const person = await firstId();
  const firstTitle = await cell(2).innerText();
  await focus(2);
  for (const action of ['click', 'Enter']) {
    if (action === 'click') await cell(2).click();
    else await press(action);
    assert.equal(await editor.inputValue(), firstTitle);
    await press('Escape');
    await at(0, 2);
    assert.deepEqual(updates, []);
    assert.equal(await editing.count(), 0);
  }
  assert.equal(reads.length, 2);
  assert.deepEqual(reads[0].postDataJSON(), reads[1].postDataJSON());

  await open('people-narrow');
  const saved = Promise.withResolvers();
  const isSave = (request) =>
    /mutation UpdateOnePerson/.test(request.postData());
  const release = Promise.withResolvers();
  const delaySave = async (route) => {
    if (!isSave(route.request())) return route.fallback();
    const response = await route.fetch();
    saved.resolve();
    await release.promise;
    await route.fulfill({ response });
  };
  await page.route('**/graphql', delaySave);
  const stalePoll = (route) =>
    route.fulfill({ json: { rows: [], asOf: new Date().toISOString() } });
  await page.route('**/scope/api/records.find', stalePoll);
  await cell(2).click();
  await editor.fill('Clerk');
  const [request] = await Promise.all([
    page.waitForRequest(isSave),
    press('Enter'),
    saved.promise,
  ]);
  await graphql(
    'mutation ($id: UUID!) { updatePerson(id:$id,data:{jobTitle:"Director"}) { id } }',
    { id: person },
  );
  await cell(2).click();
  assert.equal(await editor.inputValue(), 'Director');
  await press('Escape');
  release.resolve();
  await (await request.response()).finished();
  await page.unroute('**/graphql', delaySave);
  await paint();
  reads.length = 0;
  await press('Enter');
  await page.unroute('**/scope/api/records.find', stalePoll);
  const reopened = await editor.inputValue();
  await press('Enter');
  await paint();
  assert.deepEqual(updates, [
    { idToUpdate: person, input: { jobTitle: 'Clerk' } },
  ]);
  assert.equal(reopened, 'Director');
  assert.equal(reads.length, 1);
  updates.length = 0;

  await open('projects-b');
  const savedItems = (request) =>
    /mutation UpdateOneProject/.test(request.postData()) &&
    request.postDataJSON().variables.input.keywords?.length;
  const sendSecond = Promise.withResolvers();
  const secondSave = page.waitForRequest(
    (request) => savedItems(request) === 2,
  );
  const delaySaves = async (route) => {
    const count = savedItems(route.request());
    if (!count) return route.fallback();
    if (count === 2) {
      await sendSecond.promise;
      return route.fallback();
    }
    const response = await route.fetch();
    await secondSave;
    await route.fulfill({ response });
  };
  await page.route('**/graphql', delaySaves);
  await cell(3).click();
  await editing.waitFor();
  const item = page.getByText('alpha', { exact: true }).last();
  await item.hover();
  await page
    .getByRole('button', { name: 'More options', exact: true })
    .last()
    .click();
  await page.getByText('Edit', { exact: true }).last().click();
  const input = page.getByPlaceholder('Enter value');
  await input.fill('beta');
  await Promise.all([
    page.waitForRequest((request) => savedItems(request) === 1),
    page.getByText('Add Item', { exact: true }).click(),
  ]);
  await input.fill('gamma');
  await press('Enter');
  await secondSave;
  const chips = cell(3).locator(':scope > div:first-child');
  await chips.getByText('beta', { exact: true }).waitFor();
  await paint();
  sendSecond.resolve();
  assert.equal(await editing.count(), 1);
  await chips.getByText('gamma', { exact: true }).waitFor();
  await page.unroute('**/graphql', delaySaves);
  await paint();
  assert.deepEqual(updates, [
    { idToUpdate: projectId, input: { keywords: ['beta'] } },
    { idToUpdate: projectId, input: { keywords: ['beta', 'gamma'] } },
  ]);
  assert.equal(await editing.count(), 1);
  updates.length = 0;

  const desktop = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 785 });
  await open('projects-sum', 'table');
  const mobileWidth = await loadedTableRows
    .first()
    .getByTestId('editable-cell-display-mode')
    .first()
    .evaluate((field) => field.parentElement.parentElement.offsetWidth);
  await open('projects-sum');
  await paint();
  assert.equal(
    await cell(0).evaluate((field) => field.offsetWidth),
    mobileWidth,
  );

  // Back from a full-page record follows the clicked row even when it moved.
  await open('people-narrow');
  const scrollToRow = async (index) => {
    await scroller.evaluate((element, index) => {
      element.scrollTop = index * 33 + 7;
    }, index);
    await paint();
  };
  await scrollToRow(25);
  const recordRow = rows.nth(14);
  const targetId = await recordRow.getAttribute('data-scope-list-row');
  const height = (await recordRow.boundingBox()).y;
  await recordRow.locator('[data-clickable]').first().click();
  await page.waitForURL(/\/object\/person\//);
  await rows.first().waitFor({ state: 'detached' });
  const find = '**/scope/api/records.find';
  await page.route(find, async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    const index = data.rows.findIndex(({ id }) => id === targetId);
    if (index >= 0)
      data.rows.splice(index + 3, 0, ...data.rows.splice(index, 1));
    await route.fulfill({ response, json: data });
  });
  await page.goBack();
  const returned = page.locator(`[data-scope-list-row="${targetId}"]`);
  await returned.waitFor();
  await paint();
  assert.ok(Math.abs((await returned.boundingBox()).y - height) < 1);
  await page.unroute(find);

  // A later page may contain the anchor. Draw the first one now and respect a scroll before the next arrives.
  await page.setViewportSize(desktop);
  for (const action of ['return', 'scroll', 'removed']) {
    await open('people-narrow');
    await page.waitForFunction(
      () =>
        document.querySelector('[data-scope-list-row]')?.parentElement
          .scrollHeight >
        200 * 33,
    );
    await scrollToRow(150);
    const anchor = await rows.nth(10).getAttribute('data-scope-list-row');
    await open('companies-narrow');
    const release = Promise.withResolvers();
    await page.route(find, async (route) => {
      if (!route.request().postDataJSON().after) return route.continue();
      const response = await route.fetch();
      const data = await response.json();
      await release.promise;
      if (action === 'removed')
        data.rows = data.rows.filter(({ id }) => id !== anchor);
      await route.fulfill({ response, json: data });
    });
    await page.goBack();
    await rows.first().waitFor();
    assert.equal(await scroller.evaluate((element) => element.scrollTop), 0);
    if (action === 'scroll') await scrollToRow(4);
    release.resolve();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-scope-list-row]')?.parentElement
          .scrollHeight >
        200 * 33,
    );
    await paint();
    assert.equal(
      await scroller.evaluate((element) => element.scrollTop),
      (action === 'scroll' ? 4 : 150) * 33 + 7,
    );
    await page.unroute(find);
  }

  await open('people');
  const contact = await firstId();
  await graphql(
    'mutation ($id: UUID!) { updatePerson(id:$id,data:{emails:{primaryEmail:"",additionalEmails:[]}}) { id } }',
    { id: contact },
  );
  await open('people');
  await cell(1).click();
  const email = page.getByPlaceholder('Email', { exact: true });
  const primaryEmail = `velora-${contact.slice(0, 8)}@example.com`;
  await email.fill(primaryEmail);
  await press('Enter');
  const addresses = cell(1).locator(':scope > div > a');
  await addresses.getByText(primaryEmail, { exact: true }).waitFor();
  await paint();
  assert.equal(await editing.count(), 1);
  await page.getByText('Add Email', { exact: true }).click();
  await email.fill('selora@example.com');
  await press('Enter');
  await addresses
    .getByText('selora@example.com', { exact: true })
    .waitFor({ state: 'attached' });
  await paint();
  assert.equal(await editing.count(), 1);
  assert.deepEqual(
    updates.map((update) => update.input.emails),
    [
      { primaryEmail, additionalEmails: [] },
      {
        primaryEmail,
        additionalEmails: ['selora@example.com'],
      },
    ],
  );
  await press('Escape');
  await editing.waitFor({ state: 'detached' });
  await paint();
  assert.equal(updates.length, 2);
  updates.length = 0;

  console.log(
    'View changes, fresh reads on click and Enter, late responses and consecutive saves passed.',
  );

  await open('projects-sum');
  const header = page.locator('[data-scope-list-header] > div').nth(1);
  const handle = await header.getByRole('separator').boundingBox();
  const start = (await header.boundingBox()).width;
  const beforeDrag = await firstId();
  await page.mouse.move(handle.x + 5, handle.y + 12);
  await page.mouse.down();
  await page.mouse.move(handle.x + 52, handle.y + 12, { steps: 5 });
  await paint();
  assert.equal((await cell(1).boundingBox()).width, start + 47);
  await Promise.all([
    page.waitForResponse((response) =>
      response.request().postData()?.includes('updateViewField('),
    ),
    page.mouse.up(),
  ]);
  assert.equal(await firstId(), beforeDrag);
  assert.equal(await page.getByText('Update view', { exact: true }).count(), 0);
  await open('projects-sum');
  assert.equal((await header.boundingBox()).width, start + 47);
  assert.equal((await cell(1).boundingBox()).width, start + 47);

  await focusColumn('projects-a', 3);
  const checkboxId = await firstId();
  await duringRead(
    () => page.keyboard.down('Enter'),
    () => page.keyboard.down('Enter'),
  );
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await paint();
  assert.equal(updates.length, 1);
  assert.equal(updates[0].idToUpdate, checkboxId);
  assert.equal(typeof updates[0].input.billable, 'boolean');
  updates.length = 0;
  await open('people-narrow');
  await press('ArrowDown');
  for (const modifier of ['ctrlKey', 'metaKey']) {
    await page.evaluate((modifier) => {
      for (const type of ['keydown', 'keyup'])
        document.body.dispatchEvent(
          new KeyboardEvent(type, {
            key: 'x',
            code: 'KeyA',
            [modifier]: true,
            bubbles: true,
          }),
        );
    }, modifier);
    await paint();
    assert.equal(await ticked.count(), 0);
  }
  await page.keyboard.down('Control');
  await page.keyboard.down('x');
  await page.keyboard.up('Control');
  await page.keyboard.down('x');
  await page.keyboard.up('x');
  assert.equal(await ticked.count(), 0);
  await page.keyboard.down('Control');
  await page.keyboard.down('a');
  await page.keyboard.down('a');
  await page.keyboard.up('a');
  await page.keyboard.up('Control');
  assert.ok((await ticked.count()) > 1);

  for (const modifier of ['Control', 'Meta']) {
    await focusColumn('projects-a', 3);
    const project = await firstId();
    await page.keyboard.down(modifier);
    await page.keyboard.down('Enter');
    await page.keyboard.up(modifier);
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await checkNoEdit();
    await page.waitForURL((url) =>
      url.searchParams.get('panel')?.endsWith(project),
    );
  }

  for (const modifier of ['Shift', 'Alt', 'Control', 'Meta']) {
    await focusColumn('people-narrow', 1);
    await page.keyboard.down('ArrowRight');
    await press(modifier);
    await page.keyboard.up('ArrowRight');
    await at(0, 2);
    await page.keyboard.down('Enter');
    await editor.waitFor();
    await press(modifier);
    await page.keyboard.up('Enter');
    await paint();
    assert.equal(await editor.count(), 1);
    assert.deepEqual(updates, []);
    assert.equal(await ticked.count(), 0);
  }

  await focusColumn('people-narrow', 2);
  await page.route('**/scope/api/records.find', stalePoll);
  await change({ jobTitle: 'Coordinator' });
  await press('Enter');
  assert.equal(await editor.inputValue(), 'Coordinator');
  reads.length = 0;
  await editor.fill('Local draft');
  await page.unroute('**/scope/api/records.find', stalePoll);
  await poll();
  await cell(2)
    .locator(':scope > span')
    .getByText('Coordinator', { exact: true })
    .waitFor();
  await paint();
  assert.equal(await editor.inputValue(), 'Local draft');
  await change({ jobTitle: 'Manager' });
  await editor.waitFor({ state: 'detached' });
  await cell(2).getByText('Manager', { exact: true }).waitFor();
  await checkNoEdit();
  await press('Enter');
  assert.equal(await editor.inputValue(), 'Manager');

  await open('people-narrow');
  await rows.first().locator(':scope > div').nth(2).click();
  await editor.fill('Draft');
  reads.length = 0;
  await change({ name: { firstName: 'Veloro' } });
  await rows.first().getByText('Veloro', { exact: false }).waitFor();
  assert.equal(await editor.inputValue(), 'Draft');
  assert.deepEqual(updates, []);

  await open('companies-narrow');
  const name = cell(0).locator('[data-clickable]').first();
  const nextRow = await rows.nth(1).boundingBox();
  await name.hover();
  const tooltip = page.getByRole('tooltip');
  await tooltip.waitFor();
  assert.equal(
    await tooltip.innerText(),
    'Kvarnberga Profilering och Utveckling Aktiebolag',
  );
  assert.deepEqual(await rows.nth(1).boundingBox(), nextRow);
  await page.mouse.move(0, 0);
  await tooltip.waitFor({ state: 'hidden' });
  await checkNoEdit();

  await open('companies');
  const firstCompany = await firstId();
  const nextCompany = await rows.nth(1).getAttribute('data-scope-list-row');
  await open('people-narrow');
  await change({ companyId: firstCompany });
  await cell(1)
    .getByText(/Kvarnberga/)
    .waitFor();
  await focus(1);
  await press('Enter');
  const selectedCompany = page.getByRole('option', { selected: true });
  await selectedCompany.filter({ hasText: 'Kvarnberga' }).waitFor();
  await press('ArrowDown');
  await page
    .locator('[role="option"][data-highlighted]')
    .filter({ hasText: 'No Company' })
    .waitFor();
  await change({ companyId: nextCompany });
  await editing.waitFor({ state: 'detached' });
  await press('Enter');
  await selectedCompany.filter({ hasText: 'Lindqvarn' }).waitFor();
  await press('Enter');
  await paint();
  assert.deepEqual(updates, []);
  assert.equal(await editing.count(), 1);
  const search = page.locator('input[placeholder="Search"]:focus');
  await search.fill('Kvarnberga');
  await page.getByRole('option').filter({ hasText: 'Kvarnberga' }).waitFor();
  await change({ companyId: firstCompany });
  await editing.waitFor({ state: 'detached' });
  await press('Enter');
  await selectedCompany.filter({ hasText: 'Kvarnberga' }).waitFor();
  assert.equal(await search.inputValue(), '');
  await page.getByRole('option').nth(2).waitFor();
  assert.deepEqual(updates, []);
  console.log(
    'Reopening a dismissed picker clears the search and highlight. Enter left the new relation intact.',
  );

  for (const end of ['pointerup', 'pointercancel']) {
    await focusColumn('people-narrow', 2);
    await press('Enter');
    await editor.fill('Draft');
    await page.evaluate((end) => {
      const button = document.body.appendChild(
        document.createElement('button'),
      );
      button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      button.focus();
      button.dispatchEvent(new PointerEvent(end, { bubbles: true }));
      button.remove();
    }, end);
    await paint();
    await press('Enter');
    await checkNoEdit();
    assert.equal(await focused.count(), 0);
  }

  await focusColumn('people-narrow', 2);
  await press('h', 'x', 'Shift+KeyX', 'Delete', 'Backspace');
  await checkNoEdit();
  assert.equal(await ticked.count(), 0);
  await at(0, 2);
  console.log(
    'Held modifiers, concurrent changes, stale reads, pointer focus and inactive editing keys passed.',
  );

  await open('people-narrow');
  const failRead = (route) =>
    isRead(route.request())
      ? route.fulfill({ json: { errors: [{ message: 'Read failed' }] } })
      : route.fallback();
  await page.route('**/graphql', failRead);
  const failed = page.waitForResponse((response) => isRead(response.request()));
  await focus(2);
  await press('Enter');
  await (await failed).finished();
  await paint();
  await page.unroute('**/graphql', failRead);
  await checkNoEdit();
  await press('Enter');
  assert.equal(await editor.inputValue(), 'Manager');

  for (const action of ['Enter', 'click']) {
    for (const [view, column] of [
      ['people-narrow', 2],
      ['projects-a', 3],
    ]) {
      await focusColumn(view, column);
      await duringRead(
        () => (action === 'click' ? focused.click() : press(action)),
        () => press('Escape'),
      );
      assert.equal(reads.length, 1);
      await checkNoEdit();
      if (action === 'Enter') await at(0, column);
    }

    await focusColumn('people-narrow', 2);
    await duringRead(
      () => (action === 'click' ? focused.click() : press(action)),
      () =>
        press(
          'h',
          'ArrowLeft',
          'Backspace',
          'Delete',
          'Enter',
          'Tab',
          'x',
          'Control+a',
        ),
    );
    assert.equal(await editor.inputValue(), 'Manager');
    assert.equal(reads.length, 1);
    assert.equal(await ticked.count(), 0);
    await press('Escape');
    await checkNoEdit();
    await at(0, 2);
  }

  await focusColumn('projects-a', 2);
  await duringRead(
    () => press('Enter'),
    () => page.keyboard.type('987'),
  );
  const amount = page.getByPlaceholder('Currency', { exact: true });
  await amount.selectText();
  await page.keyboard.type('1,234');
  assert.equal(await amount.inputValue(), '1,234');
  const project = await rows.first().getAttribute('data-scope-list-row');
  await press('Enter');
  await editing.waitFor({ state: 'detached' });
  await paint();
  assert.equal(updates.length, 1);
  assert.equal(updates[0].idToUpdate, project);
  assert.equal(updates[0].input.budget.amountMicros, 1234000000);
  updates.length = 0;

  await open('people-narrow');
  await scroller.evaluate((element) => {
    element.style.height = '330px';
    element.scrollTop = 15 * 33;
  });
  await paint();
  const bottom = page.locator(
    `[data-scope-list-row][style*="top: ${24 * 33}px"]`,
  );
  await bottom.locator(':scope > div').nth(2).click();
  await editor.fill('Solaro');
  await page.evaluate(() => {
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('focus'));
  });
  await paint();
  assert.equal(await editor.inputValue(), 'Solaro');
  await page.route('**/scope/api/records.find', async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    if (route.request().postDataJSON().deletedSince)
      data.deleted = Array(2000).fill(data.rows[0]?.id);
    else data.rows.unshift(data.rows.pop());
    await route.fulfill({ response, json: data });
  });
  await poll();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-scope-list-header]').parentElement
        .parentElement.scrollTop ===
      16 * 33,
  );
  await paint();
  assert.equal(await editor.inputValue(), 'Solaro');
  assert.deepEqual(updates, []);
  await press('Escape');
  await editing.waitFor({ state: 'detached' });
  await paint();
  assert.deepEqual(updates, []);
  await page.unroute('**/scope/api/records.find');

  const size = page.viewportSize();
  await page.setViewportSize({ width: size.width, height: 430 });
  await open('people-narrow');
  // A fresh visit to the same URL starts at the top even if the previous record was scrolled into view.
  assert.equal(await scroller.evaluate((element) => element.scrollTop), 0);
  await press('ArrowDown');
  await press('Escape');
  reads.length = 0;
  await page.setViewportSize({ width: size.width, height: 1380 });
  await paint();
  assert.ok((await rows.count()) >= 38);
  for (let index = 0; index < 38; index++)
    await page.keyboard.down('ArrowDown');
  await page.keyboard.up('ArrowDown');
  assert.equal(reads.length, 0);
  await at(37);
  await page.waitForTimeout(200);
  assert.equal(reads.length, 0);
  await page.setViewportSize(size);
  console.log(
    'Pending edits, currency, bottom-row draft, resize and held arrows without reads passed.',
  );

  await open('people-narrow');
  await press('ArrowRight');
  assert.equal(await focused.count(), 0);
  await press('ArrowUp', 'ArrowDown', 'Shift+Enter');
  await at(0);
  await scroller.evaluate((element) => {
    element.scrollTop = 6 * 33;
  });
  await press('x');
  assert.equal(await ticked.count(), 0);
  await paint();
  assert.equal(await focused.count(), 0);
  await press('ArrowDown');
  await at(6);
  await press('Escape');
  await scroller.evaluate((element) => {
    element.scrollTop = 0;
  });
  await press('ArrowDown', 'x');
  await rows.first().locator('[aria-checked="true"]').waitFor();
  await press('x');
  assert.equal(await ticked.count(), 0);
  await press('x', 'ArrowDown', 'ArrowDown', 'Shift+KeyX');
  assert.equal(await ticked.count(), 3);
  await press(
    'Escape',
    'ArrowDown',
    'Enter',
    'ArrowRight',
    'ArrowRight',
    'ArrowDown',
    'ArrowUp',
  );
  await at(0, 2);
  const id = await rows.first().getAttribute('data-scope-list-row');
  await scroller.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await focused.waitFor({ state: 'detached' });
  await press('x', 'q', 'Delete');
  await press('ArrowDown');
  await focused.waitFor();
  assert.equal(
    await focused.evaluate((element) => element.style.top),
    await scroller.evaluate(
      (element) => `${(Math.floor(element.scrollTop / 33) + 1) * 33}px`,
    ),
  );
  await press('Escape');
  await scroller.evaluate((element) => {
    element.scrollTop = 0;
  });
  await page.locator(`[data-scope-list-row="${id}"]`).waitFor();
  await press('ArrowDown', 'Enter', 'ArrowRight', 'ArrowRight');
  await at(0, 2);
  await press('Control+c', 'Meta+c', 'F2', 'Home');
  assert.equal(reads.length, 0);
  await press('Enter');
  await editor.waitFor();
  await press('Shift+Tab');
  await at(0, 1);
  assert.deepEqual(updates, []);
  await press('ArrowRight', 'Enter');
  await editor.selectText();
  await page.keyboard.type('xerox');
  await editor.waitFor();
  assert.equal(await editor.inputValue(), 'xerox');
  reads.length = 0;
  await press('Tab');
  assert.equal(await ticked.count(), 0);
  await at(1, 0);
  await rows.first().getByText('xerox', { exact: true }).waitFor();
  await press('ArrowLeft', 'Escape', 'x', 'Enter', 'ArrowRight', 'ArrowRight');
  await press('Delete', 'Backspace', 'Enter');
  assert.equal(await editor.inputValue(), 'xerox');
  await editor.selectText();
  await press('Shift+KeyX');
  await editor.waitFor();
  assert.equal(await editor.inputValue(), 'X');
  reads.length = 0;
  await press('Enter');
  assert.equal(await ticked.count(), 1);
  await rows.first().locator('[aria-checked="true"]').waitFor();
  await at(1, 3);
  await rows.first().getByText('X', { exact: true }).waitFor();
  await press('ArrowUp', 'Enter');
  await editor.fill('');
  await press('Escape');
  await editing.waitFor({ state: 'detached' });
  await rows.first().getByText('X', { exact: true }).waitFor();
  assert.deepEqual(
    updates.map(({ idToUpdate, input }) => [idToUpdate, input.jobTitle]),
    ['xerox', 'X'].map((value) => [id, value]),
  );
  await press('Escape');
  await at(0);
  await press('Escape');
  assert.equal(await focused.count(), 0);
  await rows.first().locator(':scope > div').nth(2).click();
  await editor.waitFor();
  await press('Escape');
  await at(0, 2);

  reads.length = 0;
  await change({ jobTitle: 'Tavilo' });
  await focused.getByText('Tavilo', { exact: true }).waitFor();
  await press('Enter');
  await editor.waitFor();
  assert.equal(await editor.inputValue(), 'Tavilo');
  const { createPerson } = await graphql(
    'mutation { createPerson(data: {name:{firstName:"Nuvella"}, jobTitle:"Designer", position:-9500}) {id} }',
  );
  await poll();
  await page.locator(`[data-scope-list-row="${createPerson.id}"]`).waitFor();
  await at(1, 2);
  await press('Shift+Tab');
  await at(1, 1);
  await graphql('mutation ($id: UUID!) { deletePerson(id:$id) {id} }', { id });
  await poll();
  await focused.waitFor({ state: 'detached' });
  await press('x', 'q');
  assert.equal(await ticked.count(), 0);
  await focusColumn('people', 6);
  for (const key of ['q', 'Enter', 'Backspace', 'Delete']) {
    await press(key);
    await finishReads();
    await at(0, 6);
  }
  assert.equal(
    await page.getByTestId('editable-cell-edit-mode-container').count(),
    0,
  );
  assert.equal(updates.length, 2);
  await press('Escape');
  await at(0);
  const first = await rows.first().getAttribute('data-scope-list-row');
  for (const keys of [['Enter', 'Enter'], ['Control+Enter'], ['Meta+Enter']]) {
    await press(...keys);
    await page.waitForURL((url) =>
      url.searchParams.get('panel')?.endsWith(first),
    );
    await page.getByRole('button', { name: 'Close side panel' }).waitFor();
    await paint();
    await press('Escape');
    await page.waitForURL((url) => !url.searchParams.has('panel'));
    if (!(await focused.count())) await press('ArrowDown');
    await at(0);
  }
  updates.length = 0;
  await focusColumn('projects-a', 3);
  await page.evaluate(() =>
    document.body.appendChild(document.createElement('button')).focus(),
  );
  await press('Enter');
  await checkNoEdit();

  await focusColumn('people-narrow', 2);
  await rows.nth(1).evaluate((row) => {
    const link = document.createElement('a');
    link.href = '#';
    row.appendChild(link).focus();
  });
  await press('Delete');
  await checkNoEdit();
  await focusColumn('people-narrow', 2);
  await page.evaluate(() => {
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Dead',
        code: 'Quote',
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await checkNoEdit();

  await at(0, 2);
  await scroller.evaluate((element) => {
    element.style.zoom = '1.25';
    element.scrollTop = 34;
  });
  await press('Delete');
  await checkNoEdit();

  await focusColumn('people-narrow', 2);
  await duringRead(
    () => press('Enter'),
    async () => {
      await press('a');
      await scroller.evaluate((element) => {
        element.scrollTop = 6 * 33;
      });
      await press('b');
    },
  );
  await press('Enter');
  await checkNoEdit();

  const checkCancelled = async () => {
    await checkNoEdit();
    assert.equal(await focused.count(), 0);
    assert.equal(await ticked.count(), 0);
  };
  const scroll = async (top) => {
    await scroller.evaluate((element, value) => {
      element.scrollTop = value;
    }, top);
    await paint();
  };

  await focusColumn('people-narrow', 2);
  await scroller.evaluate((element) => {
    element.style.width = '500px';
    element.firstElementChild.style.width = '900px';
    for (const row of element.firstElementChild.children)
      row.firstElementChild.style.width = '540px';
    element.scrollLeft = 240;
  });
  await press('Delete');
  await checkCancelled();

  for (const key of ['Delete', 'x']) {
    await focusColumn('people-narrow', 2);
    if (key === 'x') await press('Escape');
    await press(...Array(9).fill('ArrowDown'));
    await scroller.evaluate((element) => {
      element.style.height = '330px';
      // Headless Chromium uses overlay scrollbars. Reserve a real scrollbar's 15 px.
      Object.defineProperty(element, 'clientHeight', { value: 315 });
      element.scrollTop = 8;
    });
    await press(key);
    await checkCancelled();
  }

  for (const top of [6 * 33, 60 * 33]) {
    await focusColumn('people-narrow', 2);
    await press('Enter');
    await editor.fill('a');
    await scroll(top);
    await press('b', 'Enter');
    await checkCancelled();
  }

  await focusColumn('people-narrow', 2);
  await press('Enter');
  await editor.fill('a');
  await press('Control+k');
  const close = page.getByRole('button', { name: 'Close side panel' });
  await close.waitFor();
  await close.focus();
  await press('Tab');
  await checkCancelled();

  await focusColumn('people-narrow', 2);
  await duringRead(
    () => press('Enter'),
    async () => {
      await press('a', 'b');
      await scroll(6 * 33);
      await focused.waitFor({ state: 'detached' });
      await scroll(0);
      await press('Backspace');
    },
  );
  await checkCancelled();

  await focusColumn('people-narrow', 2);
  await press(...Array(8).fill('ArrowDown'));
  await at(8, 2);
  await press('Enter');
  await editor.fill('a');
  await scroller.evaluate((element) => {
    element.style.height = '180px';
  });
  await checkCancelled();

  await press(
    'ArrowDown',
    'Enter',
    'ArrowRight',
    'ArrowRight',
    ...Array(25).fill('ArrowDown'),
  );
  assert.equal(
    await focused.evaluate(
      (element) => element.closest('[data-scope-list-row]').style.top,
    ),
    `${26 * 33}px`,
  );
  assert.ok(
    await scroller.evaluate(
      (element) =>
        element.scrollTop > 0 &&
        element.querySelector('[data-scope-focus]').getBoundingClientRect()
          .bottom <=
          element.getBoundingClientRect().top + element.clientHeight,
    ),
  );

  await open('people-narrow');
  await rows.first().locator(':scope > div').nth(2).click();
  await editor.fill('Tavilo');
  await page.evaluate(() =>
    document.body.appendChild(document.createElement('button')).focus(),
  );
  await press('Tab');
  await checkCancelled();

  await focusColumn('people-narrow', 2);
  await press('ArrowDown');
  const moved = await rows.nth(1).getAttribute('data-scope-list-row');
  await page.route('**/scope/api/records.find', async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    if (route.request().postDataJSON().deletedSince)
      data.deleted = Array(2000).fill(moved);
    else if (data.rows[1]?.id === moved)
      data.rows.splice(40, 0, ...data.rows.splice(1, 1));
    await route.fulfill({ response, json: data });
  });
  await poll();
  await page.waitForFunction(
    (id) =>
      document.querySelectorAll('[data-scope-list-row]')[1]?.dataset
        .scopeListRow !== id,
    moved,
  );
  await checkCancelled();
  await page.unroute('**/scope/api/records.find');

  await open('people-narrow');
  const source = page.url();
  for (const [object, action] of [
    ['person', { modifiers: ['Control'] }],
    ['company', { button: 'middle' }],
  ]) {
    const chip = rows.locator(`a[href^="/object/${object}/"]`).first();
    const href = await chip.getAttribute('href');
    const [tab] = await Promise.all([
      context.waitForEvent('page'),
      chip.click(action),
    ]);
    await tab.waitForURL(origin + href, { waitUntil: 'commit' });
    await tab.close();
    assert.equal(page.url(), source);
    assert.equal(await editing.count(), 0);
  }

  const companyLink = rows.locator('a[href^="/object/company/"]').first();
  const destination = await companyLink.getAttribute('href');
  await companyLink.focus();
  await press('Enter');
  await page.waitForURL((url) => url.searchParams.get('panel') === destination);

  for (const [view, column] of [
    ['projects-b', 1],
    ['companies', 2],
  ]) {
    for (const action of ['click', 'Enter']) {
      await focusColumn(view, column);
      const record = await firstId();
      await press('q', 'Delete', 'Backspace');
      await checkNoEdit();
      if (action === 'click') await focused.click({ position: { x: 2, y: 5 } });
      else await press(action);
      await page.waitForURL((url) =>
        url.searchParams.get('panel')?.endsWith(record),
      );
      assert.equal(await editing.count(), 0);
      assert.deepEqual(updates, []);
    }
  }

  await focusColumn('people-narrow', 2);
  const target = await rows.first().getAttribute('data-scope-list-row');
  await press('Enter');
  await editor.fill('ab');
  {
    const { createPerson } = await graphql(
      'mutation { createPerson(data: {name:{firstName:"Nuvoro"}, position:-9600}) {id} }',
    );
    await poll();
    await page.locator(`[data-scope-list-row="${createPerson.id}"]`).waitFor();
    await at(1, 2);
    await press('Backspace');
  }
  assert.deepEqual(updates, []);
  await editor.waitFor();
  assert.equal(await editor.inputValue(), 'a');
  await press('Enter');
  await rows.nth(1).getByText('a', { exact: true }).waitFor();
  assert.deepEqual(updates, [{ idToUpdate: target, input: { jobTitle: 'a' } }]);
  updates.length = 0;

  const empty = Promise.withResolvers();
  await page.route('**/scope/api/records.find', async (route) => {
    await empty.promise;
    await route.fulfill({ json: { rows: [], asOf: new Date().toISOString() } });
  });
  const projects = views.find((view) => view.key === 'projects-sum');
  await page.goto(
    `${origin}/objects/projects?viewId=${projects.viewId}&list=scope`,
  );
  const loading = page.locator('[data-scope-list-header] + [aria-busy="true"]');
  await loading.locator(':scope > div').first().waitFor();
  assert.ok((await loading.boundingBox()).height > 0);
  empty.resolve();
  const emptyView = page.getByText(
    'No records matching the filter criteria were found.',
  );
  await emptyView.waitFor();
  assert.equal(await loading.count(), 0);
  assert.equal(await rows.count(), 0);

  await page.route('**/scope/api/records.search', (route) =>
    route.fulfill({ json: { matches: [] } }),
  );
  const query = page.getByPlaceholder('Search', { exact: true });
  await query.fill('No matches');
  await query.blur();
  await page.getByText('No results', { exact: true }).waitFor();
  assert.equal(await emptyView.count(), 0);
  assert.equal(await loading.count(), 0);
  await page.unroute('**/scope/api/records.search');
  await page.unroute('**/scope/api/records.find');

  for (const [status, code] of [
    [401, 'unauthorized'],
    [403, 'forbidden'],
  ]) {
    await open('companies');
    await press('ArrowDown', 'x');
    await ticked.first().waitFor();
    await page.route('**/scope/api/records.find', (route) =>
      route.fulfill({ status, json: { code } }),
    );
    await poll();
    await loadedTableRows.first().waitFor();
    assert.equal(await rows.count(), 0);
    await page.reload();
    await loadedTableRows.first().waitFor();
    assert.equal(await rows.count(), 0);
    await page.unroute('**/scope/api/records.find');
  }

  for (const column of [2, 1]) {
    await focusColumn('people-narrow', column);
    await press('Enter');
    await editing.waitFor();
    await page.route('**/scope/api/records.find', (route) =>
      route.fulfill({
        json: {
          rows: [],
          asOf: new Date().toISOString(),
          ...(route.request().postDataJSON().deletedSince
            ? { deleted: Array(2000).fill(target) }
            : { next: { id: target } }),
        },
      }),
    );
    await poll();
    await loadedTableRows.first().waitFor();
    assert.equal(await editing.count(), 0);
    await page.waitForFunction(() => document.activeElement === document.body);
    await paint();
    await press('ArrowDown');
    await page
      .locator('[data-testid^="row-id-"][data-focused="true"]')
      .waitFor();
    await page.unroute('**/scope/api/records.find');
  }
  console.log(
    'Control focus, hidden cells, delayed reads, Backspace after insertion, dead keys and table fallback passed.',
  );

  for (const [view, column] of [
    ['projects-a', 5],
    ['projects-b', 3],
  ]) {
    await focusColumn(view, column);
    await press('q');
    await checkNoEdit();
    await press('Enter');
    await editing.waitFor();
    assert.deepEqual(updates, []);
  }

  const { createPeople } = await graphql(
    'mutation ($data: [PersonCreateInput!]!) { createPeople(data: $data) { id } }',
    {
      data: ['00 Anchor', '01 Vilo', '02 Savo', '04 Runa'].map((firstName) => ({
        name: { firstName },
      })),
    },
  );
  const [, edited, following, afterSort] = createPeople;
  await open('people');
  await page.locator('[data-scope-list-header] > div').first().click();
  const record = ({ id }) => page.locator(`[data-scope-list-row="${id}"]`);
  const editedRow = record(edited);
  const checkEditorMove = async (
    key,
    scenario,
    [from, to],
    mutate,
    successor = following,
  ) => {
    await rows.nth(from).and(editedRow).waitFor();
    await focus(4);
    await press(...Array(from).fill('ArrowDown'), 'Enter');
    const jobTitle = `${key} after ${scenario}`;
    await editor.fill(jobTitle);
    await mutate();
    await poll();
    await rows.nth(to).and(editedRow).waitFor();
    await at(to, 4);
    assert.equal(await editor.inputValue(), jobTitle);
    await press(key);
    await editing.waitFor({ state: 'detached' });
    await editedRow.getByText(jobTitle, { exact: true }).waitFor();
    assert.deepEqual(updates.splice(0), [
      { idToUpdate: edited.id, input: { jobTitle } },
    ]);
    const destination = key === 'Enter' ? record(successor) : editedRow;
    assert.equal(
      await destination
        .locator(':scope > div')
        .nth(key === 'Enter' ? 4 : 5)
        .getAttribute('data-scope-focus'),
      '',
      jobTitle,
    );
    await press('Escape', 'Escape');
    console.log(`${jobTitle} landed on the expected record and field.`);
  };
  for (const key of ['Enter', 'Tab']) {
    const id = crypto.randomUUID();
    await checkEditorMove(key, 'insertion', [1, 2], () =>
      graphql(
        'mutation ($id: UUID!) { createPerson(data:{id:$id,name:{firstName:"00 Felo"}}) {id} }',
        { id },
      ),
    );
    await checkEditorMove(key, 'removal', [2, 1], () =>
      graphql('mutation ($id: UUID!) { deletePerson(id:$id) {id} }', { id }),
    );
  }
  const rename = (firstName) =>
    graphql(
      'mutation ($id: UUID!, $firstName: String!) { updatePerson(id:$id,data:{name:{firstName:$firstName}}) {id} }',
      { id: edited.id, firstName },
    );
  await checkEditorMove(
    'Enter',
    're-sort',
    [1, 2],
    () => rename('03 Vilo'),
    afterSort,
  );
  await checkEditorMove('Tab', 're-sort', [2, 1], () => rename('01 Vilo'));

  const other = await signIn(context.browser(), origin);
  for (const mode of ['scope', 'table']) {
    const { createPerson, createCompany } = await graphql(
      'mutation { createPerson(data:{position:-12000}) {id} createCompany(data:{position:-12000}) {id} }',
    );
    for (const [view, id, fields] of [
      [
        'people',
        createPerson.id,
        [
          [1, 'primaryEmail', 'emails', `${createPerson.id}@example.org`],
          [2, 'primaryPhoneNumber', 'phones', '700000002'],
          [5, 'primaryLinkUrl', 'linkedinLink', 'https://example.org/new'],
          [0, 'firstName', 'name', 'Velqua'],
        ],
      ],
      [
        'companies',
        createCompany.id,
        [[5, 'addressStreet1', 'address', '17 Example Road']],
      ],
    ]) {
      const company = view === 'companies';
      const cells =
        mode === 'table'
          ? page
              .getByTestId(`row-id-${id}`)
              .getByTestId('editable-cell-display-mode')
          : page.locator(`[data-scope-list-row="${id}"] > div`);
      for (const [column, part, field, value] of fields) {
        await open(view, mode);
        await cells
          .nth(column)
          .click({ position: { x: column === 0 ? 3 : 10, y: 12 } });
        await editing.waitFor();
        updates.length = 0;
        await other.graphql(
          `mutation ($id: UUID!, $data: ${company ? 'Company' : 'Person'}UpdateInput!) {
             ${company ? 'updateCompany' : 'updatePerson'}(id:$id,data:$data) {id}
          }`,
          {
            id,
            data: {
              [field]:
                field === 'phones'
                  ? {
                      [part]: value,
                      primaryPhoneCallingCode: '+46',
                      primaryPhoneCountryCode: 'SE',
                    }
                  : { [part]: value },
            },
          },
        );
        await page.mouse.click(10, 10);
        await editing.waitFor({ state: 'detached' });
        await paint();
        const { record } = await graphql(
          `query ($id: UUID!) {record: ${company ? 'company' : 'person'}(filter:{id:{eq:$id}}){${field}{${part}}}}`,
          { id },
        );
        assert.deepEqual(updates, [], `${mode} submitted untouched ${field}`);
        assert.equal(record[field][part], value);
      }
    }
    await graphql(
      'mutation ($p:UUID!, $c:UUID!) { deletePerson(id:$p){id} deleteCompany(id:$c){id} }',
      { p: createPerson.id, c: createCompany.id },
    );
  }
  await other.context.close();

  await page.close();
  console.log(
    'Keyboard navigation, ticks, edits, read-only cells, poll, reload, removal, Date and Array editors, and opening rich text and one-to-many relations in the record passed.',
  );
};

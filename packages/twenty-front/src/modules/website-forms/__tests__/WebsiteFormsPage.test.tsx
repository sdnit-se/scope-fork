import { randomUUID } from 'node:crypto';
import { StrictMode, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AppPath,
  type WebsiteSubmission,
  type WebsiteSubmissionsPage,
} from 'twenty-shared/types';
import { WebsiteFormsPage } from '@/website-forms/WebsiteFormsPage';

jest.mock('@/ui/layout/page/components/PageCardHeader', () => ({
  PageCardHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
jest.mock('@/ui/layout/page/components/PageCardLayout', () => ({
  PageCardLayout: ({
    header,
    children,
  }: {
    header: ReactNode;
    children: ReactNode;
  }) => (
    <>
      {header}
      {children}
    </>
  ),
}));

const id = randomUUID(),
  memberId = randomUUID(),
  personId = randomUUID(),
  formId = randomUUID();
const form = {
  id: formId,
  name: 'Kontaktsida',
  sourceFormId: 'contact',
  kind: 'CONTACT_REQUEST',
  followUpOwnerId: null,
};
const item: WebsiteSubmission = {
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
  pageUrl: 'https://shebang.se/contact',
  name: 'Malin',
  email: 'malin@example.org',
  company: 'Scope',
  phone: '123',
  message: 'Tell me more',
  eventName: null,
  newsletterOptIn: false,
  fields: [{ name: 'team', value: ['CRM', 'Marketing'] }],
  task: null,
  form,
  person: {
    id: personId,
    name: 'Malin',
    email: 'malin@example.org',
    companyId: randomUUID(),
    companyName: 'Scope',
    contactTypes: ['CUSTOMER'],
    openOpportunityCount: 2,
  },
  opportunity: null,
};
const second = {
  ...item,
  id: randomUUID(),
  name: 'Max',
  message: 'See you soon',
};
const page: WebsiteSubmissionsPage = {
  submissions: [item, second],
  nextCursor: null,
  counts: {
    open: 2,
    held: 1,
    spam: 1,
    handled: 5,
    byForm: { contact: 3, events: 2 },
    events: [{ name: 'Lunch & Learn', count: 2 }],
  },
  members: [
    { id: memberId, name: 'Anna', avatarUrl: null, email: 'anna@example.org' },
  ],
  currentMemberId: memberId,
  canUpdateFormOwner: true,
  activeForms: [
    form,
    {
      ...form,
      id: randomUUID(),
      kind: 'RECRUITMENT',
      name: 'Jobbansökan',
      sourceFormId: 'jobs',
    },
    {
      ...form,
      id: randomUUID(),
      kind: null,
      name: 'Unknown form',
      sourceFormId: 'unknown',
    },
    {
      ...form,
      id: randomUUID(),
      name: 'Career',
      sourceFormId: 'shebang-site:career',
    },
  ],
};
const originalFetch = globalThis.fetch;
const width = window.innerWidth;
const fetchMock = jest.fn();
const response = (body: object) => ({ ok: true, json: async () => body });
const answer = (body: object) =>
  fetchMock.mockResolvedValueOnce(response(body));
const deferResponse = () => {
  let finish!: (body: object) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = (body) => resolve(response(body));
    }),
  );
  return async (body: object) => {
    await act(async () => {
      finish(body);
    });
  };
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const location = () => screen.getByTestId('path').textContent;
const Location = () => (
  <output data-testid="path">{useLocation().pathname}</output>
);
const show = (path = '/forms') => {
  render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <Location />
        <Routes>
          <Route path={AppPath.Forms} element={<WebsiteFormsPage />} />
          <Route path={AppPath.FormSubmission} element={<WebsiteFormsPage />} />
        </Routes>
      </MemoryRouter>
    </StrictMode>,
  );
  return userEvent.setup();
};
beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(response(page));
  globalThis.fetch = fetchMock;
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  Object.defineProperty(window, 'innerWidth', {
    value: width,
    configurable: true,
  });
});
it('loads once after mounting and navigates the queue without fetching again', async () => {
  const user = show();
  expect(fetchMock).not.toHaveBeenCalled();
  const panel = await screen.findByRole('article');
  expect(panel).toHaveTextContent('CRM, Marketing');
  expect(panel).toHaveTextContent('Open deals · 2');
  expect(screen.getByRole('link', { name: 'Open contact' })).toHaveAttribute(
    'href',
    '/object/person/' + personId,
  );
  await user.click(button(/Max/));
  expect(location()).toBe('/forms/' + second.id);
  expect(screen.getByRole('article')).toHaveTextContent('See you soon');
  await user.keyboard('k');
  expect(location()).toBe('/forms/' + id);
  await user.keyboard('j{Enter}');
  expect(location()).toBe('/forms/' + second.id);
  await user.keyboard('/');
  expect(screen.getByRole('searchbox')).toHaveFocus();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
it('combines status, form, event and debounced search on the server', async () => {
  const user = show();
  await screen.findByRole('article');
  await user.click(button('Needs review'));
  await screen.findByRole('article');
  await user.click(button('Kontaktsida'));
  await screen.findByRole('article');
  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Event' }),
    'Lunch & Learn',
  );
  await screen.findByRole('article');
  await user.type(screen.getByRole('searchbox'), 'Malin');
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(5));
  expect(fetchMock.mock.calls[4][0]).toContain(
    '?view=all&state=held&sourceFormId=contact&event=Lunch+%26+Learn&q=Malin',
  );
});
it('selects a deep link beyond the first page without opening the wrong contact', async () => {
  const older = { ...second, id: randomUUID(), name: 'Older contact' };
  answer(page);
  answer({ submission: older });
  show('/forms/' + older.id);
  expect(await screen.findByRole('article')).toHaveTextContent('Older contact');
  expect(fetchMock.mock.calls[1][0]).toMatch(
    '/website-submissions/' + older.id,
  );
});
it('appends a cursor page and resets pagination on a new view', async () => {
  answer({
    ...page,
    submissions: [item],
    nextCursor: item.receivedAt + '|' + id,
  });
  answer({ ...page, submissions: [second] });
  const user = show();
  await user.click(await screen.findByRole('button', { name: 'Show more' }));
  expect(await screen.findByRole('button', { name: /Max/ })).toBeVisible();
  expect(button(/Malin/)).toBeVisible();
  expect(fetchMock.mock.calls[1][0]).toContain('cursor=');
  await user.click(button('Done'));
  await screen.findByRole('article');
  expect(fetchMock.mock.calls[2][0]).toMatch(/\?view=handled$/);
});
it('assigns the follow-up, creates a deal, and links directly to the result', async () => {
  const user = show();
  const select = await screen.findByRole('combobox', { name: 'Assign' });
  const task = {
    id: randomUUID(),
    status: 'TODO',
    assigneeId: memberId,
    assigneeName: 'Anna',
    dueAt: null,
  };
  answer({ submission: { ...item, task } });
  await user.selectOptions(select, memberId);
  await waitFor(() => expect(select).toHaveValue(memberId));
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
    assigneeId: memberId,
  });
  const opportunity = {
    id: randomUUID(),
    name: 'Scope deal',
    stage: 'QUALIFICATION',
  };
  answer({
    opportunityId: opportunity.id,
    submission: {
      ...item,
      task,
      triageState: 'handled',
      opportunityId: opportunity.id,
      opportunity,
    },
  });
  await user.click(button('Create deal'));
  expect(
    await screen.findByRole('link', { name: 'Open deal' }),
  ).toHaveAttribute('href', '/object/opportunity/' + opportunity.id);
  expect(screen.queryByRole('button', { name: 'Create deal' })).toBeNull();
  expect(fetchMock.mock.calls[2][0]).toMatch(/\/deal$/);
});
it('marks done, reopens, dismisses and restores without losing the detail', async () => {
  const user = show();
  await screen.findByRole('article');
  for (const [label, triageState] of [
    ['Mark done', 'handled'],
    ['Reopen', 'open'],
    ['Dismiss as spam', 'spam'],
    ['Restore', 'open'],
  ]) {
    answer({ submission: { ...item, triageState } });
    await user.click(await screen.findByRole('button', { name: label }));
    const [url, options] = fetchMock.mock.calls.at(-1);
    expect(url).toContain(id + '/triage');
    expect(JSON.parse(options.body)).toEqual({ triageState });
  }
  expect(
    await screen.findByRole('button', { name: 'Mark done' }),
  ).toBeVisible();
});
it('explains held fields and refreshes after requeue', async () => {
  answer({
    ...page,
    submissions: [{ ...item, state: 'held', reason: 'invalid-fields: email' }],
  });
  const user = show();
  expect(await screen.findByText(/Some answers/)).toBeVisible();
  answer({ requeued: true });
  await user.click(button('Try again'));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  expect(fetchMock.mock.calls[1][0]).toContain(id + '/requeue');
});
it('opens and closes a mobile sheet', async () => {
  Object.defineProperty(window, 'innerWidth', {
    value: 390,
    configurable: true,
  });
  const user = show();
  await user.click(await screen.findByRole('button', { name: /Max/ }));
  const sheet = await screen.findByRole('dialog', { name: 'Max' });
  expect(within(sheet).getByRole('article')).toHaveTextContent('See you soon');
  await user.click(within(sheet).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(location()).toBe('/forms'));
});
it('only offers owner edits for eligible active forms', async () => {
  const user = show();
  await user.click(screen.getByRole('tab', { name: 'Active forms' }));
  const select = await screen.findByRole('combobox', {
    name: /Follow-up owner.*Kontaktsida/,
  });
  expect(
    screen.queryByText(/Jobbansökan|Unknown form|Career|Recruitment/),
  ).toBeNull();
  expect(
    screen.getAllByRole('combobox', { name: /Follow-up owner/ }),
  ).toHaveLength(1);
  answer({ id: formId, followUpOwnerId: memberId });
  await user.selectOptions(select, memberId);
  await waitFor(() => expect(select).toHaveValue(memberId));
  const [url, options] = fetchMock.mock.calls.at(-1);
  expect(url).toContain('forms/' + formId + '/owner');
  expect(JSON.parse(options.body)).toEqual({ followUpOwnerId: memberId });
});
it('disables duplicate submissions and reports a failed save', async () => {
  const user = show();
  const create = await screen.findByRole('button', { name: 'Create deal' });
  let reject: () => void = () => {};
  fetchMock.mockImplementationOnce(
    () =>
      new Promise((_, fail) => {
        reject = () => fail(new Error());
      }),
  );
  await user.dblClick(create);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  reject();
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save');
});
it('does not offer to restore automatic spam or assign it', async () => {
  answer({
    ...page,
    submissions: [{ ...item, state: 'spam', triageState: 'spam' }],
  });
  show('/forms/' + item.id);
  const panel = within(await screen.findByRole('article'));
  expect(panel.queryByRole('button', { name: 'Restore' })).toBeNull();
  expect(panel.queryByRole('combobox', { name: 'Assign' })).toBeNull();
});
it('keeps form owners read-only without update permission', async () => {
  fetchMock.mockResolvedValue(response({ ...page, canUpdateFormOwner: false }));
  const user = show();
  await user.click(screen.getByRole('tab', { name: 'Active forms' }));
  expect(await screen.findByText('Kontaktsida')).toBeVisible();
  expect(
    screen.queryByText(/Jobbansökan|Unknown form|Career|Recruitment/),
  ).toBeNull();
  expect(
    screen.queryByRole('combobox', { name: /Follow-up owner/ }),
  ).toBeNull();
});

it('excludes recruitment and unclassified forms from incoming filters even with legacy counts', async () => {
  answer({
    ...page,
    counts: {
      ...page.counts,
      byForm: { jobs: 1, unknown: 1, 'shebang-site:career': 1 },
    },
  });
  show();
  await screen.findByRole('article');
  expect(
    screen.queryByRole('button', {
      name: /Jobbansökan|Unknown form|Career|jobs|unknown|shebang-site:career/,
    }),
  ).toBeNull();
});

it('prevents assigning or creating deals for pending submissions', async () => {
  answer({ ...page, submissions: [{ ...item, state: 'pending' }] });
  show();
  expect(
    await screen.findByRole('combobox', { name: 'Assign' }),
  ).toBeDisabled();
  expect(button('Create deal')).toBeDisabled();
  expect(button('Mark done')).toBeEnabled();
});

it('keeps the newer desktop selection when an auto-selected submission finishes saving', async () => {
  const user = show();
  await screen.findByRole('article');
  const finish = deferResponse();
  await user.click(button('Mark done'));
  await user.click(button(/Max/));
  await finish({ submission: { ...item, triageState: 'handled' } });
  expect(location()).toBe('/forms/' + second.id);
  expect(screen.getByRole('article')).toHaveTextContent('See you soon');
  expect(screen.queryByRole('button', { name: /Malin/ })).toBeNull();
  expect(button(/^To handle/)).toHaveTextContent('1');
});

it('stays on the new filter when a previous auto-selection finishes saving', async () => {
  const user = show();
  await screen.findByRole('article');
  const finish = deferResponse();
  await user.click(button('Mark done'));
  answer({ ...page, submissions: [{ ...second, triageState: 'handled' }] });
  await user.click(button('Done'));
  expect(await screen.findByRole('article')).toHaveTextContent('See you soon');
  answer({
    ...page,
    counts: { ...page.counts, open: 1, handled: 6 },
    submissions: [
      { ...second, triageState: 'handled' },
      { ...item, triageState: 'handled' },
    ],
  });
  await finish({ submission: { ...item, triageState: 'handled' } });
  expect(await screen.findByRole('button', { name: /Malin/ })).toBeVisible();
  expect(location()).toBe('/forms');
  expect(button('Done')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('article')).toHaveTextContent('See you soon');
  expect(button(/^To handle/)).toHaveTextContent('1');
});

it('does not navigate from active forms on a late save', async () => {
  const user = show();
  await screen.findByRole('article');
  const finish = deferResponse();
  await user.click(button('Mark done'));
  await user.click(screen.getByRole('tab', { name: 'Active forms' }));
  await screen.findByRole('combobox', { name: /Follow-up owner/ });
  await finish({ submission: { ...item, triageState: 'handled' } });
  expect(location()).toBe('/forms');
  expect(screen.getByRole('tab', { name: 'Active forms' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

it('keeps a second mobile sheet open after the first requeue finishes', async () => {
  Object.defineProperty(window, 'innerWidth', {
    value: 390,
    configurable: true,
  });
  answer({ ...page, submissions: [{ ...item, state: 'held' }, second] });
  const user = show('/forms/' + id);
  const firstSheet = await screen.findByRole('dialog', { name: 'Malin' });
  const finish = deferResponse();
  await user.click(
    within(firstSheet).getByRole('button', { name: 'Try again' }),
  );
  await user.click(within(firstSheet).getByRole('button', { name: 'Close' }));
  await user.click(await screen.findByRole('button', { name: /Max/ }));
  const secondSheet = await screen.findByRole('dialog', { name: 'Max' });
  await finish({ requeued: true });
  expect(location()).toBe('/forms/' + second.id);
  expect(secondSheet).toBeVisible();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await user.click(within(secondSheet).getByRole('button', { name: 'Close' }));
  await user.click(await screen.findByRole('button', { name: /Malin/ }));
  expect(
    await screen.findByRole('combobox', { name: 'Assign' }),
  ).toBeDisabled();
});

const firstPage = {
  ...page,
  submissions: [item],
  nextCursor: item.receivedAt + '|' + id,
};

it('retries the same failed cursor from Show more', async () => {
  answer(firstPage);
  fetchMock.mockRejectedValueOnce(new Error());
  answer({ ...page, submissions: [second] });
  const user = show();
  await user.click(await screen.findByRole('button', { name: 'Show more' }));
  await screen.findByText(/Could not load submissions/);
  await user.click(button('Show more'));
  expect(await screen.findByRole('button', { name: /Max/ })).toBeVisible();
  expect(fetchMock.mock.calls[2][0]).toBe(fetchMock.mock.calls[1][0]);
  expect(button(/Malin/)).toBeVisible();
});

it('keeps a deep-linked edit once when the same submission arrives in the next page', async () => {
  answer(firstPage);
  answer({ submission: second });
  const user = show('/forms/' + second.id);
  const assign = await screen.findByRole('combobox', { name: 'Assign' });
  answer({
    submission: {
      ...second,
      task: {
        id: randomUUID(),
        assigneeId: memberId,
        assigneeName: 'Anna',
        status: 'TODO',
        dueAt: null,
      },
    },
  });
  await user.selectOptions(assign, memberId);
  await screen.findByRole('button', { name: /Max/ });
  answer({ ...page, submissions: [second] });
  await user.click(button('Show more'));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull(),
  );
  expect(screen.getAllByRole('button', { name: /Max/ })).toHaveLength(1);
  expect(assign).toHaveValue(memberId);
});

it('reconciles saves across pagination and a second save without losing either count', async () => {
  answer(firstPage);
  const user = show();
  await screen.findByRole('article');
  const finish = deferResponse();
  await user.click(button('Mark done'));
  answer({ ...page, submissions: [second] });
  await user.click(button('Show more'));
  await user.click(await screen.findByRole('button', { name: /Max/ }));
  answer({ submission: { ...second, triageState: 'handled' } });
  await user.click(button('Mark done'));
  await screen.findByRole('button', { name: 'Reopen' });
  await finish({ submission: { ...item, triageState: 'handled' } });
  expect(button(/^To handle/)).toHaveTextContent('0');
  expect(screen.getByText('No matching submissions.')).toBeVisible();
  expect(screen.getByRole('article')).toHaveTextContent('See you soon');
});

it.each(['open', 'spam'] as const)(
  'adjusts form and event facets both ways in the %s view',
  async (view) => {
    const event = {
      ...item,
      eventName: 'Lunch & Learn',
      sourceFormId: 'retired',
      triageState: view,
    };
    const data = {
      ...page,
      submissions: [event],
      counts: {
        ...page.counts,
        byForm: { retired: 1 },
        events: [{ name: event.eventName, count: 1 }],
      },
    };
    answer(data);
    const user = show();
    await screen.findByRole('article');
    if (view === 'spam') {
      answer(data);
      await user.click(button('Spam'));
      await screen.findByRole('article');
    }
    expect(button('retired')).toBeVisible();
    expect(
      screen.getByRole('option', { name: 'Lunch & Learn (1)' }),
    ).toBeInTheDocument();
    answer({
      submission: { ...event, triageState: view === 'spam' ? 'open' : 'spam' },
    });
    await user.click(button(view === 'spam' ? 'Restore' : 'Dismiss as spam'));
    await screen.findByText('No matching submissions.');
    expect(screen.queryByRole('button', { name: 'retired' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Event' })).toBeNull();
    answer({ submission: event });
    await user.click(button(view === 'spam' ? 'Dismiss as spam' : 'Restore'));
    expect(
      await screen.findByRole('button', { name: 'retired' }),
    ).toBeVisible();
    expect(
      screen.getByRole('option', { name: 'Lunch & Learn (1)' }),
    ).toBeInTheDocument();
  },
);

it('keeps the selected event visible when the server omits its facet', async () => {
  const user = show();
  const select = await screen.findByRole('combobox', { name: 'Event' });
  answer({ ...page, submissions: [], counts: { ...page.counts, events: [] } });
  await user.selectOptions(select, 'Lunch & Learn');
  await screen.findByText('No matching submissions.');
  expect(screen.getByRole('combobox', { name: 'Event' })).toHaveDisplayValue(
    'Lunch & Learn',
  );
});

it('updates open, held, form and event counts when a late requeue exits Needs review', async () => {
  const heldItem: WebsiteSubmission = {
    ...item,
    state: 'held',
    sourceFormId: 'retired',
    eventName: 'Lunch & Learn',
  };
  const heldSecond: WebsiteSubmission = {
    ...second,
    state: 'held',
  };
  const heldPage: WebsiteSubmissionsPage = {
    ...page,
    submissions: [heldItem, heldSecond],
    counts: {
      open: 2,
      held: 2,
      spam: 0,
      handled: 0,
      byForm: { retired: 1, contact: 1 },
      events: [{ name: 'Lunch & Learn', count: 1 }],
    },
  };
  answer(page);
  const user = show();
  await screen.findByRole('article');
  answer(heldPage);
  await user.click(button('Needs review'));
  await screen.findByRole('button', { name: 'Try again' });
  const finish = deferResponse();
  await user.click(button('Try again'));
  await user.click(button(/Max/));
  expect(await screen.findByRole('article')).toHaveTextContent('See you soon');
  await finish({ requeued: true });
  expect(screen.queryByRole('button', { name: /Malin/ })).toBeNull();
  expect(button(/^To handle/)).toHaveTextContent('1');
  expect(screen.queryByRole('button', { name: 'retired' })).toBeNull();
  expect(screen.queryByRole('combobox', { name: 'Event' })).toBeNull();
});

it('does not double-decrement counts when a switched view already reflects a requeue', async () => {
  const heldItem: WebsiteSubmission = {
    ...item,
    state: 'held',
    sourceFormId: 'retired',
    eventName: 'Lunch & Learn',
  };
  const remainingHeld: WebsiteSubmission = {
    ...second,
    state: 'held',
    sourceFormId: 'retired',
    eventName: 'Lunch & Learn',
  };
  const beforePage: WebsiteSubmissionsPage = {
    ...page,
    submissions: [heldItem, remainingHeld],
    counts: {
      open: 2,
      held: 2,
      spam: 0,
      handled: 0,
      byForm: { retired: 2 },
      events: [{ name: 'Lunch & Learn', count: 2 }],
    },
  };
  const afterPage: WebsiteSubmissionsPage = {
    ...page,
    submissions: [remainingHeld],
    counts: {
      open: 1,
      held: 1,
      spam: 0,
      handled: 0,
      byForm: { retired: 1 },
      events: [{ name: 'Lunch & Learn', count: 1 }],
    },
  };
  answer(page);
  const user = show();
  await screen.findByRole('article');
  answer(beforePage);
  await user.click(button('Needs review'));
  await screen.findByRole('button', { name: 'Try again' });
  const finish = deferResponse();
  await user.click(button('Try again'));
  // Switch away and back while requeue is in flight; server already reflects it.
  answer(page);
  await user.click(button(/^To handle/));
  await screen.findByRole('article');
  answer(afterPage);
  await user.click(button('Needs review'));
  expect(await screen.findByRole('article')).toHaveTextContent('See you soon');
  answer(afterPage);
  await finish({ requeued: true });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(6));
  expect(button(/^To handle/)).toHaveTextContent('1');
  expect(button('retired')).toBeVisible();
  expect(
    screen.getByRole('option', { name: 'Lunch & Learn (1)' }),
  ).toBeInTheDocument();
});

it('replaces a stale in-flight Done response when Mark done finishes first', async () => {
  const user = show();
  await screen.findByRole('article');
  const finishSave = deferResponse();
  await user.click(button('Mark done'));
  const finishStaleDone = deferResponse();
  await user.click(button('Done'));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  answer({
    ...page,
    counts: { ...page.counts, open: 1, handled: 6 },
    submissions: [
      { ...item, triageState: 'handled' },
      { ...second, triageState: 'handled' },
    ],
  });
  await finishSave({ submission: { ...item, triageState: 'handled' } });
  expect(await screen.findByRole('button', { name: /Malin/ })).toBeVisible();
  // Resolving the aborted earlier Done fetch must not wipe the fresh page.
  await finishStaleDone({
    ...page,
    submissions: [{ ...second, triageState: 'handled' }],
  });
  expect(button(/Malin/)).toBeVisible();
  expect(button(/^To handle/)).toHaveTextContent('1');
});

it('restarts reconciliation when another save completes during a silent refresh', async () => {
  const user = show();
  await screen.findByRole('article');
  const finishMalin = deferResponse();
  await user.click(button('Mark done'));
  answer(page);
  await user.click(button('All'));
  await screen.findByRole('article');
  const finishStaleRefresh = deferResponse();
  await finishMalin({ submission: { ...item, triageState: 'handled' } });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
  await user.click(button(/Max/));
  expect(await screen.findByRole('article')).toHaveTextContent('See you soon');
  const finishMax = deferResponse();
  await user.click(button('Mark done'));
  answer({
    ...page,
    counts: { ...page.counts, open: 0, handled: 7 },
    submissions: [
      { ...item, triageState: 'handled' },
      { ...second, triageState: 'handled' },
    ],
  });
  await finishMax({ submission: { ...second, triageState: 'handled' } });
  expect(await screen.findByRole('button', { name: 'Reopen' })).toBeVisible();
  // Resolving the superseded refresh must not revert Max to "Mark done".
  await finishStaleRefresh({
    ...page,
    counts: { ...page.counts, open: 1, handled: 6 },
    submissions: [{ ...item, triageState: 'handled' }, second],
  });
  expect(button('Reopen')).toBeVisible();
  expect(button(/^To handle/)).toHaveTextContent('0');
});

it('blocks Show more while a silent refresh is reconciling', async () => {
  const user = show();
  await screen.findByRole('article');
  const finishMalin = deferResponse();
  await user.click(button('Mark done'));
  answer(firstPage);
  await user.click(button('All'));
  await screen.findByRole('button', { name: 'Show more' });
  const finishRefresh = deferResponse();
  await finishMalin({ submission: { ...item, triageState: 'handled' } });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
  expect(button('Show more')).toBeDisabled();
  await finishRefresh({
    ...firstPage,
    counts: { ...page.counts, open: 1, handled: 6 },
    submissions: [{ ...item, triageState: 'handled' }],
  });
  expect(button(/^To handle/)).toHaveTextContent('1');
  expect(button('Show more')).toBeEnabled();
});

it('revalidates a pending submission on page two without dropping paginated rows', async () => {
  jest.useFakeTimers();
  try {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const pendingSecond: WebsiteSubmission = { ...second, state: 'pending' };
    answer(firstPage);
    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/forms']}>
          <Location />
          <Routes>
            <Route path={AppPath.Forms} element={<WebsiteFormsPage />} />
            <Route
              path={AppPath.FormSubmission}
              element={<WebsiteFormsPage />}
            />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    );
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    await screen.findByRole('button', { name: 'Show more' });
    answer({ ...page, submissions: [pendingSecond] });
    await user.click(button('Show more'));
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    expect(await screen.findByRole('button', { name: /Max/ })).toBeVisible();
    await user.click(button(/Max/));
    expect(
      await screen.findByRole('combobox', { name: 'Assign' }),
    ).toBeDisabled();
    answer({ submission: { ...second, state: 'processed' } });
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(
      await screen.findByRole('combobox', { name: 'Assign' }),
    ).toBeEnabled();
    expect(button(/Malin/)).toBeVisible();
    expect(button(/Max/)).toBeVisible();
  } finally {
    jest.useRealTimers();
  }
});

it('does not let an in-flight silent refresh overwrite a saved form owner', async () => {
  const user = show();
  await screen.findByRole('article');
  const finishMalin = deferResponse();
  await user.click(button('Mark done'));
  answer(page);
  await user.click(screen.getByRole('tab', { name: 'Active forms' }));
  const ownerSelect = await screen.findByRole('combobox', {
    name: /Follow-up owner/,
  });
  const finishStaleRefresh = deferResponse();
  await finishMalin({ submission: { ...item, triageState: 'handled' } });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
  answer({ id: formId, followUpOwnerId: memberId });
  answer({
    ...page,
    activeForms: [{ ...form, followUpOwnerId: memberId }],
  });
  await user.selectOptions(ownerSelect, memberId);
  await waitFor(() => expect(ownerSelect).toHaveValue(memberId));
  // Resolving the superseded refresh must not revert the saved owner.
  await finishStaleRefresh(page);
  expect(ownerSelect).toHaveValue(memberId);
});

it('applies a concurrent triage change from a pending poll in place without dropping page two', async () => {
  jest.useFakeTimers();
  try {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const third: WebsiteSubmission = {
      ...second,
      id: randomUUID(),
      name: 'Nora',
      message: 'Unrelated page two row',
    };
    const pendingSecond: WebsiteSubmission = { ...second, state: 'pending' };
    answer(page);
    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/forms']}>
          <Location />
          <Routes>
            <Route path={AppPath.Forms} element={<WebsiteFormsPage />} />
            <Route
              path={AppPath.FormSubmission}
              element={<WebsiteFormsPage />}
            />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    );
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    await screen.findByRole('article');
    answer({ ...firstPage, counts: { ...page.counts, open: 3 } });
    await user.click(button('All'));
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    await screen.findByRole('button', { name: 'Show more' });
    answer({ ...page, submissions: [pendingSecond, third] });
    await user.click(button('Show more'));
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    await user.click(await screen.findByRole('button', { name: /Max/ }));
    const finishSave = deferResponse();
    await user.click(button('Mark done'));
    // Poll observes the processed + handled state before Mark done PATCH returns.
    answer({
      submission: { ...second, state: 'processed', triageState: 'handled' },
    });
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(await screen.findByRole('button', { name: 'Reopen' })).toBeVisible();
    expect(button(/Nora/)).toBeVisible();
    expect(button(/^To handle/)).toHaveTextContent('2');
    await finishSave({
      submission: { ...second, state: 'processed', triageState: 'handled' },
    });
    expect(button(/Nora/)).toBeVisible();
    expect(button(/^To handle/)).toHaveTextContent('2');
  } finally {
    jest.useRealTimers();
  }
});

it('tracks pending poll attempts per ID and moves on to the second pending row', async () => {
  jest.useFakeTimers();
  try {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const pendingFirst: WebsiteSubmission = { ...item, state: 'pending' };
    const pendingSecond: WebsiteSubmission = { ...second, state: 'pending' };
    answer({ ...page, submissions: [pendingFirst, pendingSecond] });
    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/forms']}>
          <Location />
          <Routes>
            <Route path={AppPath.Forms} element={<WebsiteFormsPage />} />
            <Route
              path={AppPath.FormSubmission}
              element={<WebsiteFormsPage />}
            />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    );
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    await screen.findByRole('article');
    // First pending row stays pending for all 5 checks.
    for (let attempt = 0; attempt < 5; attempt++) {
      answer({ submission: pendingFirst });
      await act(async () => {
        jest.advanceTimersByTime(3000);
      });
    }
    // Sixth tick moves on to the second pending row and settles it.
    answer({ submission: { ...second, state: 'processed' } });
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    await user.click(button(/Max/));
    expect(
      await screen.findByRole('combobox', { name: 'Assign' }),
    ).toBeEnabled();
    // Alternating back to the exhausted first row must not trigger a 6th poll.
    const callsBeforeSwitch = fetchMock.mock.calls.length;
    await user.click(button(/Malin/));
    await act(async () => {
      jest.advanceTimersByTime(6000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(callsBeforeSwitch);
  } finally {
    jest.useRealTimers();
  }
});

it('inserts a deep-linked pending row into the queue when polling observes it reopen', async () => {
  jest.useFakeTimers();
  try {
    const deepId = randomUUID();
    const deepPending: WebsiteSubmission = {
      ...second,
      id: deepId,
      name: 'Nora',
      message: 'Deep linked row',
      state: 'pending',
      triageState: 'handled',
    };
    answer(page);
    answer({ submission: deepPending });
    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/forms/' + deepId]}>
          <Location />
          <Routes>
            <Route path={AppPath.Forms} element={<WebsiteFormsPage />} />
            <Route
              path={AppPath.FormSubmission}
              element={<WebsiteFormsPage />}
            />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    );
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    expect(await screen.findByRole('article')).toHaveTextContent(
      'Deep linked row',
    );
    answer({
      submission: { ...deepPending, state: 'processed', triageState: 'open' },
    });
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(await screen.findByRole('button', { name: /Nora/ })).toBeVisible();
    expect(button(/^To handle/)).toHaveTextContent('3');
  } finally {
    jest.useRealTimers();
  }
});

it('counts an aborted in-flight poll toward the five-attempt cap', async () => {
  jest.useFakeTimers();
  try {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const pendingFirst: WebsiteSubmission = { ...item, state: 'pending' };
    const pendingSecond: WebsiteSubmission = { ...second, state: 'pending' };
    answer({ ...page, submissions: [pendingFirst, pendingSecond] });
    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/forms']}>
          <Location />
          <Routes>
            <Route path={AppPath.Forms} element={<WebsiteFormsPage />} />
            <Route
              path={AppPath.FormSubmission}
              element={<WebsiteFormsPage />}
            />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    );
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    await screen.findByRole('article');
    for (let attempt = 0; attempt < 4; attempt++) {
      answer({ submission: pendingFirst });
      await act(async () => {
        jest.advanceTimersByTime(3000);
      });
    }
    // Start the 5th request, then switch rows before it finishes so it aborts.
    deferResponse();
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    await user.click(button(/Max/));
    answer({ submission: { ...second, state: 'processed' } });
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    const callsAfterSecond = fetchMock.mock.calls.length;
    // Returning to the first row must not issue a 6th request.
    await user.click(button(/Malin/));
    await act(async () => {
      jest.advanceTimersByTime(6000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(callsAfterSecond);
  } finally {
    jest.useRealTimers();
  }
});

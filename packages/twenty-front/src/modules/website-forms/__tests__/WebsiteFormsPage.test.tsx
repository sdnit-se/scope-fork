import { randomUUID } from 'node:crypto';
import { StrictMode, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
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
  ],
};
const originalFetch = globalThis.fetch;
const width = window.innerWidth;
const fetchMock = jest.fn();
const response = (body: object) => ({ ok: true, json: async () => body });
const answer = (body: object) =>
  fetchMock.mockResolvedValueOnce(response(body));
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
it('shows private recruitment counts as Recruitment and edits an active owner', async () => {
  const user = show();
  await user.click(screen.getByRole('tab', { name: 'Active forms' }));
  const select = await screen.findByRole('combobox', {
    name: /Follow-up owner.*Kontaktsida/,
  });
  expect(screen.getByText('Recruitment')).toBeVisible();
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
  expect(await screen.findByText('Recruitment')).toBeVisible();
  expect(
    screen.queryByRole('combobox', { name: /Follow-up owner/ }),
  ).toBeNull();
});

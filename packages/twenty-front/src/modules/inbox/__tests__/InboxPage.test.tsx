import { randomUUID } from 'node:crypto';
import { Provider } from 'jotai';
import { type ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AppPath,
  type InboxItem,
  type InboxResponse,
  type WebsiteSubmission,
} from 'twenty-shared/types';
import { InboxPage, snoozeUntil } from '@/inbox/InboxPage';
import { useInboxUnreadCount } from '@/inbox/useInboxUnreadCount';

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

const createTask = (title: string): InboxItem => {
  const id = randomUUID();
  return {
    key: 'task:' + id,
    kind: 'task',
    title,
    subtitle: 'Eva',
    detail: 'TODO',
    occurredAt: new Date().toISOString(),
    dueAt: null,
    urgent: false,
    unread: true,
    dismissed: false,
    snoozedUntil: null,
    fingerprint: 'TODO|',
    href: '/object/task/' + id,
    task: {
      id,
      title,
      status: 'TODO',
      dueAt: null,
      personId: randomUUID(),
      personName: 'Eva',
      companyName: 'Scope',
    },
  };
};
const first = createTask('Call customer'),
  second = createTask('Review plan');
const page: InboxResponse = {
  items: [first, second],
  counts: {
    active: 2,
    unread: 2,
    snoozed: 0,
    dismissed: 0,
    byKind: {
      task: 2,
      deal: 0,
      mail_sorting: 0,
      application: 0,
      website_submission: 0,
    },
  },
  members: [],
  warnings: [],
};
const response = (body: object) => ({ ok: true, json: async () => body });
const originalFetch = globalThis.fetch;
const width = window.innerWidth;
const fetchMock = jest.fn();
const writes = () =>
  fetchMock.mock.calls.filter(([, options]) => options?.method);
const deferred = () => {
  let finish!: (body: object) => void;
  let fail!: () => void;
  const promise = new Promise((resolve) => {
    finish = (body) => resolve(response(body));
    fail = () => resolve({ ok: false });
  });
  return {
    promise,
    fail: async () => {
      await act(async () => fail());
    },
    resolve: async (body: object) => {
      await act(async () => finish(body));
    },
  };
};
const Badge = () => <output>{useInboxUnreadCount()}</output>;
const show = (path = '/inbox') => {
  render(
    <Provider>
      <MemoryRouter initialEntries={[path]}>
        <Badge />
        <Routes>
          <Route path={AppPath.Inbox} element={<InboxPage />} />
          <Route path={AppPath.InboxItem} element={<InboxPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return userEvent.setup();
};
beforeEach(() => {
  fetchMock
    .mockReset()
    .mockImplementation(async (url: string) =>
      response(url.endsWith('/summary') ? { unreadCount: 2 } : page),
    );
  globalThis.fetch = fetchMock;
});
afterEach(() => {
  jest.restoreAllMocks();
  globalThis.fetch = originalFetch;
  Object.defineProperty(window, 'innerWidth', {
    value: width,
    configurable: true,
  });
});
const button = (name: string | RegExp) => screen.getByRole('button', { name });

it('reads an explicit selection once and keeps a manual unread toggle across refresh races', async () => {
  const user = show();
  await screen.findByText('Call customer');
  expect(writes()).toHaveLength(0);
  await user.click(button(/Call customer/));
  expect(
    await screen.findByRole('link', { name: 'Open task' }),
  ).toHaveAttribute('href', first.href);
  expect(screen.getByRole('status')).toHaveTextContent('1');
  const stale = deferred();
  fetchMock.mockReturnValueOnce(stale.promise);
  await user.click(button('Refresh'));
  fetchMock
    .mockResolvedValueOnce(response({}))
    .mockResolvedValueOnce(response(page));
  await user.keyboard('u');
  await waitFor(() => expect(writes()).toHaveLength(2));
  expect(writes().map(([, options]) => JSON.parse(options.body))).toEqual([
    { action: 'read' },
    { action: 'unread' },
  ]);
  await stale.resolve({ ...page, items: [] });
  expect(button('Mark as read')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('2');
});

it('serializes a read and completion and refreshes the latest filter after writes settle', async () => {
  const user = show();
  await screen.findByText('Call customer');
  const read = deferred();
  fetchMock.mockReturnValueOnce(read.promise);
  await user.click(button(/Call customer/));
  await user.click(button('Mark done'));
  await user.click(button('Snoozed'));
  expect(writes()).toHaveLength(1);
  fetchMock
    .mockResolvedValueOnce(response({}))
    .mockResolvedValueOnce(response({ ...page, items: [] }));
  await read.resolve({});
  await screen.findByText('No matching items.');
  expect(writes()[1][0]).toContain('/tasks/' + first.task?.id + '/complete');
  expect(fetchMock.mock.calls.at(-1)?.[0]).toContain('view=snoozed');
});

it('navigates with J and K, focuses details and ignores shortcuts in selects', async () => {
  const user = show();
  await screen.findByText('Review plan');
  await user.keyboard('jj');
  expect(
    screen.getByRole('heading', { name: 'Review plan' }),
  ).toBeInTheDocument();
  await user.keyboard('k{Enter}');
  expect(document.activeElement).toContainElement(button('Mark done'));
  await user.click(screen.getByRole('combobox'));
  await user.keyboard('e');
  expect(writes().every(([, options]) => options.method === 'PATCH')).toBe(
    true,
  );
  await user.click(button(/Call customer/));
  await user.keyboard('h');
  await waitFor(() =>
    expect(JSON.parse(writes().at(-1)?.[1].body).action).toBe('snooze'),
  );
});

it('opens deep links in a sheet and recovers after a rejected save', async () => {
  Object.defineProperty(window, 'innerWidth', {
    value: 480,
    configurable: true,
  });
  fetchMock.mockImplementation(async (_url: string, options: RequestInit) =>
    options.method ? { ok: false } : response(page),
  );
  show('/inbox/' + first.key);
  expect(await screen.findByRole('dialog')).toHaveTextContent('Call customer');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /Could not save your change/,
  );
  expect(
    await screen.findByRole('button', { name: 'Mark as read' }),
  ).toBeInTheDocument();
});

it('ignores a late sidebar response and throttles focus requests', async () => {
  const list = deferred(),
    summary = deferred();
  fetchMock
    .mockReturnValueOnce(list.promise)
    .mockReturnValueOnce(summary.promise);
  const user = show();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  await list.resolve(page);
  await user.click(button(/Review plan/));
  await summary.resolve({ unreadCount: 85 });
  window.dispatchEvent(new Event('focus'));
  expect(screen.getByRole('status')).toHaveTextContent('1');
  expect(
    fetchMock.mock.calls.filter(([url]) => url.endsWith('/summary')),
  ).toHaveLength(1);
});

it('schedules local mornings, including the following week on Monday', () => {
  const monday = new Date(2026, 11, 21, 19, 45);
  expect(snoozeUntil('tomorrow', monday)).toBe(
    new Date(2026, 11, 22, 9).toISOString(),
  );
  expect(snoozeUntil('monday', monday)).toBe(
    new Date(2026, 11, 28, 9).toISOString(),
  );
  expect(snoozeUntil('later', monday)).toBe(
    new Date(2026, 11, 21, 22, 45).toISOString(),
  );
});

const id = randomUUID();
const submission: WebsiteSubmission = {
  id,
  submissionId: '1',
  formId: randomUUID(),
  sourceFormId: 'contact',
  personId: null,
  receivedAt: first.occurredAt,
  submittedAt: first.occurredAt,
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
  name: 'Signe',
  email: null,
  company: null,
  phone: null,
  message: 'Send a quote',
  eventName: null,
  newsletterOptIn: false,
  fields: [],
  person: null,
  form: null,
  task: null,
  opportunity: null,
};
const form: InboxItem = {
  ...first,
  key: 'form:' + id,
  kind: 'website_submission',
  title: 'Signe',
  task: undefined,
  submission,
  unread: false,
};

const formPage: InboxResponse = {
  ...page,
  items: [form, second],
  counts: {
    ...page.counts,
    unread: 1,
    byKind: { ...page.counts.byKind, website_submission: 1, task: 1 },
  },
};

it('keeps the active task selected when a previous form finishes triage', async () => {
  const triage = deferred();
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith('/triage') ? triage.promise : response(formPage),
  );
  const user = show();
  await user.click(await screen.findByRole('button', { name: /Signe/ }));
  expect(await screen.findByText('Send a quote')).toBeInTheDocument();
  await user.click(button('Mark done'));
  await user.click(button(/Review plan/));
  fetchMock.mockResolvedValue(
    response({ ...page, items: [{ ...second, unread: false }] }),
  );
  await triage.resolve({
    submission: { ...submission, triageState: 'handled' },
  });
  await waitFor(() =>
    expect(screen.queryByText('Signe')).not.toBeInTheDocument(),
  );
  expect(screen.getByRole('link', { name: 'Open task' })).toHaveAttribute(
    'href',
    second.href,
  );
});

it('selects the focused row on Enter and moves focus to its details', async () => {
  const user = show();
  await user.click(
    await screen.findByRole('button', { name: /Call customer/ }),
  );
  await user.tab();
  expect(button(/Review plan/)).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(screen.getByRole('link', { name: 'Open task' })).toHaveAttribute(
    'href',
    second.href,
  );
  expect(document.activeElement).toContainElement(button('Mark done'));
});

it.each(['e', 'h', 'u'])(
  'ignores %s when focus and selection are on different rows',
  async (key) => {
    const user = show();
    await user.click(
      await screen.findByRole('button', { name: /Call customer/ }),
    );
    await user.tab();
    expect(button(/Review plan/)).toHaveFocus();
    await user.keyboard(key);
    expect(writes().map(([, options]) => JSON.parse(options.body))).toEqual([
      { action: 'read' },
    ]);
    expect(screen.getByRole('link', { name: 'Open task' })).toHaveAttribute(
      'href',
      first.href,
    );
  },
);

const focusLater = async () => {
  const later = Date.now() + 61000;
  jest.spyOn(Date, 'now').mockReturnValue(later);
  await act(async () => {
    window.dispatchEvent(new Event('focus'));
  });
};
const summaries = () =>
  fetchMock.mock.calls.filter(([url]) => url.endsWith('/summary'));
const expectUnread = (count: number) => {
  expect(screen.getByRole('status')).toHaveTextContent(String(count));
  expect(button(/Inbox/)).toHaveTextContent('Inbox' + count);
};

it('shares one mount and one focus request across both sidebar badges', async () => {
  render(
    <Provider>
      <Badge />
      <Badge />
    </Provider>,
  );
  await waitFor(() => expect(screen.getAllByText('2')).toHaveLength(2));
  expect(summaries()).toHaveLength(1);
  fetchMock.mockResolvedValueOnce(response({ unreadCount: 8 }));
  await focusLater();
  expect(screen.getAllByText('8')).toHaveLength(2);
  expect(summaries()).toHaveLength(2);
});

it('applies unread to the focus-refreshed total instead of the old page total', async () => {
  const user = show();
  await user.click(
    await screen.findByRole('button', { name: /Call customer/ }),
  );
  expectUnread(1);
  fetchMock.mockResolvedValueOnce(response({ unreadCount: 8 }));
  await focusLater();
  expectUnread(8);
  await user.click(button('Mark as unread'));
  expectUnread(9);
});

it('keeps the header and badge in sync when focus returns during a slow read', async () => {
  const user = show();
  await screen.findByText('Call customer');
  const read = deferred();
  fetchMock.mockReturnValueOnce(read.promise);
  await user.click(button(/Call customer/));
  expectUnread(1);
  const requests = summaries().length;
  await focusLater();
  expect(summaries()).toHaveLength(requests);
  expectUnread(1);
  await read.resolve({});
  expectUnread(1);
});

it('reports a failed form save after switching to a task', async () => {
  const triage = deferred();
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith('/triage') ? triage.promise : response(formPage),
  );
  const user = show();
  await user.click(await screen.findByRole('button', { name: /Signe/ }));
  await user.click(button('Mark done'));
  await user.click(button(/Review plan/));
  await triage.fail();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /Could not save your change for Signe/,
  );
  expect(screen.getByRole('link', { name: 'Open task' })).toHaveAttribute(
    'href',
    second.href,
  );
});

it('removes a handled form and updates counts before a failed refresh', async () => {
  const triage = deferred();
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith('/triage') ? triage.promise : response(formPage),
  );
  const user = show();
  await user.click(await screen.findByRole('button', { name: /Signe/ }));
  await user.click(button('Mark done'));
  await user.click(button('Mark as unread'));
  expectUnread(2);
  fetchMock.mockResolvedValue({ ok: false });
  await triage.resolve({
    submission: { ...submission, triageState: 'handled' },
  });
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /Could not load your inbox/,
  );
  expect(screen.queryByText('Signe')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Mark done' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Forms' }),
  ).not.toBeInTheDocument();
  expectUnread(1);
});

it('keeps a refreshed page count when an earlier focus summary arrives late', async () => {
  const user = show();
  await screen.findByText('Call customer');
  const summary = deferred();
  fetchMock.mockReturnValueOnce(summary.promise);
  await focusLater();
  fetchMock.mockResolvedValueOnce(
    response({ ...page, counts: { ...page.counts, unread: 6 } }),
  );
  await user.click(button('Refresh'));
  expectUnread(6);
  await summary.resolve({ unreadCount: 85 });
  expectUnread(6);
});

it('lets a newer focus summary supersede an older in-flight page load', async () => {
  const pageLoad = deferred();
  const summary = deferred();
  fetchMock.mockImplementation((url: string) =>
    url.endsWith('/summary') ? summary.promise : pageLoad.promise,
  );
  show();
  await focusLater();
  await pageLoad.resolve({ ...page, counts: { ...page.counts, unread: 2 } });
  await screen.findByText('Call customer');
  expectUnread(2);
  await summary.resolve({ unreadCount: 8 });
  expectUnread(8);
});

it('keeps a requeued form pending when the follow-up refresh fails', async () => {
  const held = { ...form, submission: { ...submission, state: 'held' } };
  fetchMock.mockResolvedValue(response({ ...formPage, items: [held, second] }));
  const user = show();
  await user.click(await screen.findByRole('button', { name: /Signe/ }));
  expect(screen.getByText('Needs review')).toBeInTheDocument();
  fetchMock
    .mockResolvedValueOnce(response({ requeued: true }))
    .mockResolvedValue({ ok: false });
  await user.click(button('Try again'));
  await screen.findByText('Could not load your inbox.');
  await user.click(button(/Signe/));
  expect(screen.queryByText('Needs review')).not.toBeInTheDocument();
  expect(screen.getByText('To handle')).toBeInTheDocument();
});

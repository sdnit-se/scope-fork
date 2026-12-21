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
  const promise = new Promise((resolve) => {
    finish = (body) => resolve(response(body));
  });
  return {
    promise,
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

it('keeps the active task selected when a previous form finishes triage', async () => {
  const id = randomUUID();
  const submission = {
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
    name: 'Malin',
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
  const form = {
    ...first,
    key: 'form:' + id,
    kind: 'website_submission',
    title: 'Malin',
    task: undefined,
    submission,
    unread: false,
  };
  const triage = deferred();
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith('/triage')
      ? triage.promise
      : response({ ...page, items: [form, second] }),
  );
  const user = show();
  await user.click(await screen.findByRole('button', { name: /Malin/ }));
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
    expect(screen.queryByText('Malin')).not.toBeInTheDocument(),
  );
  expect(screen.getByRole('link', { name: 'Open task' })).toHaveAttribute(
    'href',
    second.href,
  );
});

import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { type InboxContents, type InboxItem as Item } from 'scope';
import { AppPath } from 'twenty-shared/types';

import InboxPage, { snoozeUntil } from '~/areas/inbox/InboxPage';

jest.mock('@/ui/layout/page/components/PageCardHeader', () => ({
  PageCardHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
jest.mock('@/ui/layout/page/components/PageCardLayout', () => ({
  PageCardLayout: ({ children }: { children: ReactNode }) => children,
}));

const task = (title: string, more: Partial<Item> = {}): Item => ({
  what: `task:${title}`,
  kind: 'task',
  id: title,
  title,
  about: 'Eva · Fjell',
  person: 'eva',
  state: 'To do',
  late: false,
  facts: 'todo ',
  read: false,
  dismissed: false,
  ...more,
});

let items: Item[];
let steps: { do: string; with: Record<string, unknown> }[];
let refuses: boolean;
const width = window.innerWidth;

const show = (path = '/inbox') => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        {[AppPath.Inbox, AppPath.InboxItem].map((address) => (
          <Route key={address} path={address} element={<InboxPage />} />
        ))}
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
};
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const done = () => steps.filter((step) => step.do !== 'inbox');

beforeEach(() => {
  items = [task('Call'), task('Plan', { read: true })];
  steps = [];
  refuses = false;
  Object.defineProperty(window, 'innerWidth', {
    value: 1200,
    configurable: true,
  });
  globalThis.fetch = jest.fn(async (address: string, how?: RequestInit) => {
    if (address.endsWith('/live')) return new Promise(() => {});
    const [step] = JSON.parse(`${how?.body}`).steps;
    steps.push(step);
    const inbox: InboxContents = {
      items,
      unread: items.filter(({ read }) => !read).length,
      missing: [],
      rests: [],
    };
    return refuses && step.do !== 'inbox'
      ? {
          ok: false,
          status: 403,
          json: async () => ({
            code: 'forbidden',
            sentence: 'That is not yours.',
          }),
        }
      : {
          ok: true,
          status: 200,
          json: async () => ({ answers: [step.do === 'inbox' ? inbox : {}] }),
        };
  }) as unknown as typeof fetch;
});
afterAll(() =>
  Object.defineProperty(window, 'innerWidth', {
    value: width,
    configurable: true,
  }),
);

it('marks what is opened as read, once, and what was read is left alone', async () => {
  const user = show();
  await user.click(await button(/Call/));
  expect(await screen.findByRole('heading', { name: 'Call' })).toBeVisible();
  expect(done()).toEqual([
    { do: 'inbox.mark', with: { what: 'task:Call', read: true } },
  ]);
  await user.click(await button(/Plan/));
  expect(done()).toHaveLength(1);
});

it('has what is open beside the list on a computer, also where something else takes most of the width', async () => {
  globalThis.ResizeObserver = class {
    constructor(private tell: ResizeObserverCallback) {}
    observe = () =>
      this.tell([{ contentRect: { width: 500 } } as ResizeObserverEntry], this);
    unobserve = () => {};
    disconnect = () => {};
  };
  show('/inbox/task:Call');
  expect(await screen.findByRole('heading', { name: 'Call' })).toBeVisible();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('goes by the keyboard: down, done, and away until tomorrow', async () => {
  const user = show();
  await button(/Call/);
  await user.keyboard('j');
  await screen.findByRole('heading', { name: 'Call' });
  await user.keyboard('e');
  expect(done()).toContainEqual({
    do: 'change',
    with: { changes: [{ kind: 'task', id: 'Call', set: { state: 'done' } }] },
  });
  await user.keyboard('k');
  await user.keyboard('h');
  expect(done().at(-1)).toEqual({
    do: 'inbox.mark',
    with: { what: 'task:Call', until: snoozeUntil('tomorrow') },
  });
});

it('shows what was put away where it was put, and takes it back', async () => {
  items = [
    task('Later', { until: '2099-01-01T08:00:00Z' }),
    task('Never', { dismissed: true }),
  ];
  const user = show('/inbox?view=snoozed');
  await user.click(await button(/Later/));
  await user.click(await button('Move to inbox'));
  expect(done().at(-1)?.with).toEqual({ what: 'task:Later', back: true });
  await user.click(await button('Dismissed'));
  expect(screen.queryByText('Later')).not.toBeInTheDocument();
  await user.click(await button(/Never/));
  await user.click(await button('Restore'));
  expect(done().at(-1)?.with).toEqual({ what: 'task:Never', back: true });
});

it('says why something was refused', async () => {
  refuses = true;
  const user = show();
  await user.click(await button(/Call/));
  await user.click(await button('Dismiss'));
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent('That is not yours.'),
  );
  await act(async () => {});
});

it('sets aside until a time that has not been', () => {
  const at = (text: string) => new Date(text);
  expect(snoozeUntil('later', at('2026-12-24T10:00:00'))).toBe(
    at('2026-12-24T13:00:00').toISOString(),
  );
  expect(snoozeUntil('later', at('2026-12-24T22:30:00'))).toBe(
    at('2026-12-24T23:59:59.999').toISOString(),
  );
  expect(snoozeUntil('monday', at('2026-12-27T10:00:00'))).toBe(
    at('2026-12-28T09:00:00').toISOString(),
  );
  expect(snoozeUntil('monday', at('2026-12-28T10:00:00'))).toBe(
    at('2027-01-04T09:00:00').toISOString(),
  );
});

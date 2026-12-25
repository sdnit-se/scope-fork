import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { type Find, Refused, scope, type Total } from 'scope';
import { AppPath } from 'twenty-shared/types';

import { kindsState } from '@/records/kinds';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { WebsiteFormsPage } from '@/website-forms/WebsiteFormsPage';
import { Provider } from 'jotai';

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

const item = {
  id: 's1',
  state: 'open',
  sender: 'Signe Berg',
  email: 'signe@example.org',
  company: 'Bergs',
  phone: '123',
  message: 'Tell me more',
  event: null,
  page: 'https://example.com/contact',
  said: {
    email: 'signe@example.org',
    message: 'Tell me more',
    team: ['Sails', 'Oars'],
    urgent: true,
  },
  agreed: false,
  caught: false,
  why: null,
  received: new Date().toISOString(),
  form: { id: 'f1', name: 'Contact page' },
  person: { id: 'p1', name: 'Signe Berg' },
  task: { id: 't1', name: 'Follow up' },
  deal: null,
};
const held = {
  ...item,
  id: 's2',
  state: 'held',
  sender: null,
  email: null,
  company: null,
  phone: null,
  message: null,
  page: null,
  said: null,
  why: 'The form is not active.',
  person: null,
  task: null,
};
const world = () => ({
  submission: [item, held] as object[],
  person: [
    {
      id: 'p1',
      name: 'Signe Berg',
      known_as: ['customer'],
      company: null,
      made_at: '2020-01-01T00:00:00Z',
    },
  ] as object[],
  company: [{ id: 'c1', name: 'Bergs Bygg' }] as object[],
  task: [{ id: 't1', owner: { id: 'm1', name: 'Anna' } }] as object[],
  form: [
    { id: 'f1', name: 'Contact page', sort: 'contact', owner: null },
  ] as object[],
  member: [
    { id: 'm1', name: 'Anna', email: 'anna@example.org' },
    { id: 'm2', name: 'Bo', email: 'bo@example.org' },
  ] as object[],
  setting: [] as object[],
});

const Where = () => <output data-testid="address">{useLocation().pathname}</output>;

/**
 * The page against a server that holds `there`. What was asked and done is in `asked` and `done`, and `tell` has all that is open asked again, as
 * when somebody has changed what is there.
 */
const show = async (there = world(), address: string = AppPath.Forms) => {
  const asked: Find[] = [];
  const done: unknown[] = [];
  const open = new Set<() => Promise<void>>();
  jest.spyOn(scope, 'watch').mockImplementation((ask, heard, sorry) => {
    const again = () => ask().then(heard, sorry);
    open.add(again);
    void again();
    return () => void open.delete(again);
  });
  jest.spyOn(scope, 'find').mockImplementation(((
    kind: keyof ReturnType<typeof world>,
    ask: Find,
  ) => {
    asked.push({ ...ask, kind });
    const is = ask.where?.field === 'id' ? ask.where.is : undefined;
    const rows = (there[kind] as { id: string }[]).filter(
      ({ id }) => is === undefined || [is].flat().includes(id),
    );
    return Promise.resolve({ rows, rests: [kind] });
  }) as never);
  jest.spyOn(scope, 'act').mockImplementation(((name: string, ask: Total) => {
    if (name !== 'total') {
      done.push([name, ask]);
      return Promise.resolve({ answer: null });
    }
    const groups = {
      state: [
        { key: 'open', count: 3 },
        { key: 'held', count: 1 },
        { key: 'done', count: 9 },
      ],
      form: [{ key: { id: 'f1', name: 'Contact page' }, count: 4 }],
      event: [
        { key: null, count: 3 },
        { key: 'Breakfast', count: 1 },
      ],
    }[ask.by as 'state'] ?? [{ key: null, count: 2 }];
    return Promise.resolve({ answer: { groups, rests: [] } });
  }) as never);
  jest.spyOn(scope, 'set').mockImplementation(((...all: unknown[]) => {
    done.push(all);
    return Promise.resolve({});
  }) as never);
  jotaiStore.set(kindsState, [
    { name: 'form', may: ['see', 'change'], fields: [] },
  ] as never);
  render(
    <Provider store={jotaiStore}>
      <MemoryRouter initialEntries={[address]}>
        <Routes>
          {[AppPath.Forms, AppPath.FormSubmission].map((path) => (
            <Route
              key={path}
              path={path}
              element={
                <>
                  <WebsiteFormsPage />
                  <Where />
                </>
              }
            />
          ))}
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  await screen.findAllByText('Contact page');
  const tell = () =>
    act(async () => void (await Promise.all([...open].map((ask) => ask()))));
  return { asked, done, tell };
};

const at = () => screen.getByTestId('address').textContent;
const article = () => within(screen.getByRole('article'));

beforeEach(() => {
  window.innerWidth = 1200;
});
afterEach(() => jest.restoreAllMocks());

it('lists what waits and shows the first with who it is from', async () => {
  const { asked } = await show();
  expect(
    screen.getByRole('button', { name: 'To handle 4' }),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(asked.find(({ order }) => order?.[0] === '-received')?.where).toEqual({
    all: [
      {
        any: [
          { field: 'form', empty: true },
          { field: 'form.sort', not: 'application' },
        ],
      },
      { field: 'state', is: ['new', 'open', 'held'] },
    ],
  });
  expect(article().getByText('Tell me more')).toBeVisible();
  expect(article().getByText('Sails, Oars')).toBeVisible();
  expect(await article().findByText('Customer')).toBeVisible();
  expect(article().getByText('Open deals · 2')).toBeVisible();
  expect(article().getByRole('link', { name: 'Open contact' })).toHaveAttribute(
    'href',
    '/object/person/p1',
  );
  // What was written where the form is not known is shown to nobody.
  expect(screen.getByText('Unknown sender')).toBeVisible();
});

it('is worked through with the keys', async () => {
  await show();
  fireEvent.keyDown(document.body, { key: 'j' });
  await waitFor(() => expect(at()).toBe('/forms/s2'));
  expect(article().getByText('The form is not active.')).toBeVisible();
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'k' });
  await waitFor(() => expect(at()).toBe('/forms/s1'));
  fireEvent.keyDown(document.body, { key: '/' });
  expect(screen.getByRole('searchbox')).toHaveFocus();
});

it('does with a submission what is asked, seen as it was', async () => {
  const user = userEvent.setup();
  const { done } = await show();
  await article().findByText('Customer');
  const press = (name: string) =>
    user.click(article().getByRole('button', { name }));
  await press('Mark done');
  await press('Create deal');
  await user.selectOptions(article().getByLabelText('Assign'), 'm2');
  await press('Works at Bergs Bygg');
  await press('Dismiss as spam');
  expect(done).toEqual([
    ['submission', 's1', { state: 'done' }, { state: 'open' }],
    ['form.deal', { submission: 's1' }],
    ['form.assign', { submission: 's1', to: 'm2' }],
    ['person', 'p1', { company: 'c1' }, { company: null }],
    ['submission', 's1', { state: 'spam' }, { state: 'open' }],
  ]);
  // It stays open though it leaves the list.
  expect(at()).toBe('/forms/s1');
});

it('names nobody as the one who answers when that is somebody who has left', async () => {
  const there = world();
  there.task = [{ id: 't1', owner: { id: 'm9', name: 'Gunnar Gone' } }];
  await show(there);
  expect(await article().findByText('Follow-up owner · Gunnar Gone')).toBeVisible();
  expect(article().getByLabelText('Assign')).toHaveValue('');
});

it('goes on showing the first that somebody reads when a newer one comes', async () => {
  const user = userEvent.setup();
  const there = world();
  const { done, tell } = await show(there);
  expect(article().getByText('Signe Berg')).toBeVisible();

  there.submission = [{ ...item, id: 's0', sender: 'Nils Ny' }, item, held];
  await tell();
  expect(screen.getAllByText('Nils Ny')).toHaveLength(1);
  await user.click(article().getByRole('button', { name: 'Mark done' }));
  expect(done).toEqual([
    ['submission', 's1', { state: 'done' }, { state: 'open' }],
  ]);
});

it('goes on showing it when a colleague has finished it, and then offers to reopen it', async () => {
  const there = world();
  const { tell } = await show(there);
  there.submission = [held, { ...item, state: 'done' }];
  await tell();
  expect(article().getByText('Signe Berg')).toBeVisible();
  expect(article().getByRole('button', { name: 'Reopen' })).toBeVisible();
});

it('shows the first of what is looked for next, and not one that was read before', async () => {
  const user = userEvent.setup();
  const there = world();
  const { tell } = await show(there);
  there.submission = [{ ...item, id: 's0', sender: 'Nils Ny' }, item, held];
  await tell();
  await user.click(screen.getByRole('button', { name: 'All' }));
  expect(await article().findByText('Nils Ny')).toBeVisible();
});

it('shows a form beside the list, and not above everything, however narrow a panel has made the page', async () => {
  const before = window.ResizeObserver;
  window.ResizeObserver = class {
    constructor(private heard: ResizeObserverCallback) {}
    observe() {
      this.heard([{ contentRect: { width: 600 } }] as never, this as never);
    }
    unobserve() {}
    disconnect() {}
  };
  try {
    await show(world(), '/forms/s1');
    expect(await screen.findByRole('article')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
  } finally {
    window.ResizeObserver = before;
  }
});

it('has one that could not be sorted sorted again, and says why when that is refused', async () => {
  const user = userEvent.setup();
  const { done } = await show(world(), '/forms/s2');
  await user.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(done).toEqual([
    ['submission', 's2', { state: 'new' }, { state: 'held' }],
  ]);
  jest
    .spyOn(scope, 'set')
    .mockRejectedValue(
      new Refused({ code: 'moved', sentence: 'Somebody was first.' }),
    );
  await user.click(article().getByRole('button', { name: 'Mark done' }));
  expect(await article().findByRole('alert')).toHaveTextContent(
    'Somebody was first.',
  );
});

it('opens one that was done or caught, and offers only what can be done with it', async () => {
  const there = world();
  there.submission = [
    { ...item, state: 'spam', caught: true },
    { ...item, id: 's3', state: 'done', deal: { id: 'd1', name: 'Boats' } },
  ];
  await show(there);
  expect(article().queryByRole('button', { name: 'Restore' })).toBeNull();
  expect(article().queryByRole('button', { name: 'Mark done' })).toBeNull();
  fireEvent.keyDown(document.body, { key: 'j' });
  expect(
    await article().findByRole('button', { name: 'Reopen' }),
  ).toBeVisible();
  expect(article().queryByRole('button', { name: 'Create deal' })).toBeNull();
  expect(article().getByRole('link', { name: 'Open deal' })).toHaveAttribute(
    'href',
    '/object/deal/d1',
  );
});

it('asks who it is when nobody or several fit', async () => {
  const user = userEvent.setup();
  const there = world();
  there.submission = [{ ...item, person: null }];
  const { done } = await show(there);
  await user.click(await article().findByRole('button', { name: 'Signe Berg' }));
  expect(done).toEqual([
    ['submission', 's1', { person: 'p1' }, { person: null }],
  ]);
});

it('makes a contact without the phone number when what was written there is none', async () => {
  const user = userEvent.setup();
  const there = world();
  there.submission = [{ ...item, person: null, phone: 'after 4 pm' }];
  there.person = [];
  await show(there);
  const change = jest
    .spyOn(scope, 'change')
    .mockRejectedValueOnce(
      new Refused({
        code: 'invalid',
        field: 'phone',
        sentence: 'That is no phone number.',
      }),
    )
    .mockResolvedValue({} as never);
  await user.click(
    await article().findByRole('button', { name: 'Make a contact' }),
  );
  expect(
    change.mock.calls.map(([[{ set }]]) => set as Record<string, unknown>),
  ).toEqual([
    expect.objectContaining({ phone: 'after 4 pm' }),
    expect.objectContaining({ phone: null, email: 'signe@example.org' }),
  ]);
  expect(article().queryByRole('alert')).toBeNull();
});

it('looks among forms, events, states and words', async () => {
  const user = userEvent.setup();
  const { asked } = await show();
  const last = () => JSON.stringify(asked.filter(({ order }) => order?.[0] === '-received').at(-1)?.where);
  await user.click(screen.getByRole('button', { name: 'Spam' }));
  expect(last()).toContain('{"field":"state","is":"spam"}');
  await user.click(screen.getByRole('button', { name: 'Contact page' }));
  expect(last()).toContain('{"field":"form","is":"f1"}');
  await user.selectOptions(screen.getByLabelText('Event'), 'Breakfast');
  expect(last()).toContain('{"field":"event","is":"Breakfast"}');
  await user.type(screen.getByRole('searchbox'), 'berg');
  await waitFor(() =>
    expect(last()).toContain('{"field":"company","has":"berg"}'),
  );
});

it('lists the active forms, who answers for them, and that no key is set up', async () => {
  const user = userEvent.setup();
  const { done } = await show();
  await act(() => user.click(screen.getByRole('tab', { name: 'Active forms' })));
  expect(await screen.findByText(/no key that it signs with/)).toBeVisible();
  await user.selectOptions(
    screen.getByLabelText('Follow-up owner · Contact page'),
    'm1',
  );
  expect(done).toEqual([['form', 'f1', { owner: 'm1' }, { owner: null }]]);
});

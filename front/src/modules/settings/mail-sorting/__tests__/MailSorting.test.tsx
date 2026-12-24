import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSyncExternalStore } from 'react';

import SettingsMailSorting from '~/pages/settings/accounts/SettingsMailSorting';
import { defaultLabels } from '../getExampleReview';

// Base UI forwards checkbox clicks to the input with a PointerEvent.
Object.assign(globalThis, {
  PointerEvent: globalThis.PointerEvent ?? MouseEvent,
});

/** The server as this page knows it: what it answers, and what it was asked to do. */
const server = {
  connection: undefined as Record<string, unknown> | undefined,
  labels: [] as Record<string, unknown>[],
  entries: [] as Record<string, unknown>[],
  mails: [] as Record<string, unknown>[],
  refuses: '',
  asked: [] as { name: string; input: unknown }[],
  turn: 0,
  heard: new Set<() => void>(),
  says: () => {
    server.turn += 1;
    server.heard.forEach((hear) => hear());
  },
  did: (name: string) =>
    server.asked.filter((one) => one.name === name).map(({ input }) => input),
};

const answers: Record<string, (input: never) => unknown> = {
  me: () => ({ member: 'sven' }),
  'gmail.connect': () => ({ url: 'https://google.test/' }),
  'sort.list': () => ({
    ids: server.mails.map((one) => one.id),
    own: ['sven@example.test'],
    done: [],
  }),
  'sort.preview': ({ ids, labels }: { ids: string[]; labels: [] }) => ({
    mails: server.mails
      .filter((one) => ids.includes(one.id as string))
      .map((mail) => decided(mail, labels)),
    unread: 0,
  }),
  'sort.decide': ({ mails, labels }: { mails: { mail: never }[]; labels: [] }) => ({
    mails: mails.map(({ mail }) => decided(mail, labels)),
    unread: 0,
  }),
};

/** Mail from a customer is Customers', and a newsletter may leave when its label says so. */
const decided = (
  mail: Record<string, unknown>,
  labels: {
    key: string;
    leaves: boolean;
    rules: { contains: string }[];
    asks: string;
  }[],
) => {
  const from = (mail.from as { address: string }).address;
  const ruled = labels.find(({ rules }) =>
    rules?.some(({ contains }) => from.endsWith(contains)),
  );
  const key =
    ruled?.key ??
    { 'news@letters.test': 'nyhetsbrev', 'kim@boats.test': 'kunder' }[from];

  return {
    evidence: { mail, sender: 'unknown', seen: {}, scores: [] },
    verdict: {
      labels: key ? [key] : [],
      outcome: key ? 'labelled' : 'undecided',
      leaves: !!key && !!labels.find((one) => one.key === key)?.leaves,
      held: null,
      why: { by: key ? [{ key, by: ruled ? 'rule' : 'kind' }] : [] },
    },
    unasked: labels.filter(({ asks }) => asks).map((one) => one.key),
  };
};

const useServer = <T,>(look: () => T) => {
  useSyncExternalStore(
    (hear) => {
      server.heard.add(hear);
      return () => server.heard.delete(hear);
    },
    () => server.turn,
  );

  return look();
};

jest.mock('scope', () => ({
  sentence: (error: Error) => error.message,
  useFind: (kind: string) =>
    useServer(() =>
      kind === 'label'
        ? server.labels
        : server.connection
          ? [server.connection]
          : [],
    ),
  useAnswer: () =>
    useServer(() => ({
      answer: {
        entries: server.entries,
        more: false,
        undoable: server.entries.filter((one) => one.undoable).length,
        rests: [],
      },
    })),
  scope: {
    act: async (name: string, input: never) => {
      server.asked.push({ name, input });
      if (server.refuses) throw new Error(server.refuses);

      return { answer: answers[name]?.(input) };
    },
    change: async (input: unknown) => {
      server.asked.push({ name: 'change', input });
      if (server.refuses) throw new Error(server.refuses);
    },
  },
}));

jest.mock('@/settings/components/layout/SettingsPageLayout', () => ({
  SettingsPageLayout: ({
    children,
    actionButton,
  }: {
    children: React.ReactNode;
    actionButton: React.ReactNode;
  }) => (
    <>
      {actionButton}
      {children}
    </>
  ),
}));

const connected = { id: 'c1', account: 'sven@example.test', changes: true };
const mail = (id: string, address: string, name: string, subject: string) => ({
  id,
  thread: `t${id}`,
  from: { name, address },
  at: new Date().toISOString(),
  subject,
  begins: '',
  inbox: true,
  starred: false,
});
const entry = (more: object) => ({
  id: 'e1',
  at: new Date().toISOString(),
  sender: 'News <news@letters.test>',
  subject: 'Ten offers',
  thread: 't1',
  labels: ['Newsletters'],
  keys: ['nyhetsbrev'],
  left: true,
  source: 'incoming',
  state: 'done',
  known: 'unknown',
  undoable: true,
  why: { by: [{ key: 'nyhetsbrev', by: 'kind' }], what: 'newsletter' },
  ...more,
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
/** Gives a mail that has no label one from the menu. */
const label = async (user: ReturnType<typeof visit>) => {
  await user.click(button('Change label for Hello there'));
  const menu = (
    await screen.findByLabelText('Find a label')
  ).closest<HTMLElement>('[aria-label="Change label"]');

  if (!menu) throw new Error('There is no menu.');
  await user.click(within(menu).getByText('Customers'));
};
const visit = () => {
  render(<SettingsMailSorting />);

  return userEvent.setup();
};
const openPreview = async () => {
  const user = visit();

  await user.click(screen.getByRole('tab', { name: 'Preview' }));
  await screen.findByText('Ten offers', { exact: false });

  return user;
};

beforeEach(() => {
  sessionStorage.clear();
  window.history.replaceState({}, '', '/settings/mail-sorting');
  Object.assign(server, {
    connection: { ...connected },
    labels: [],
    entries: [],
    mails: [
      mail('a1', 'kim@boats.test', 'Kim Lund', 'The boat'),
      mail('a2', 'news@letters.test', 'News', 'Ten offers'),
      mail('a3', 'who@else.test', 'Somebody', 'Hello there'),
    ],
    refuses: '',
    asked: [],
  });
});

it('shows with invented mail how it works before Gmail is connected, and sends nobody to Google unasked', async () => {
  server.connection = undefined;
  const user = visit();

  expect(screen.getByText(/Plan for March/)).toBeVisible();
  expect(screen.getByText(/A model at Cloudflare reads the sender/)).toBeVisible();
  expect(server.asked).toEqual([]);
  await user.click(button('Connect Gmail'));
  expect(server.did('gmail.connect')).toEqual([
    { purpose: 'sort', changes: false },
  ]);
});

it('says what came of the way to Google once', () => {
  window.history.replaceState(
    {},
    '',
    '?gmail=wrong&chose=a@x.test&needed=b@x.test',
  );
  visit();
  expect(
    screen.getByText(
      'You chose a@x.test, but sorting is set up for b@x.test. Choose b@x.test, or disconnect it first.',
    ),
  ).toBeVisible();
  expect(location.search).toBe('');
});

it('reads mail for a preview, and shows what has no label by itself', async () => {
  const user = await openPreview();

  expect(server.did('sort.list')).toHaveLength(1);
  await user.click(button(/^Needs a label/));
  expect(screen.getByText(/Hello there/)).toBeVisible();
  expect(screen.queryByText(/The boat/)).not.toBeInTheDocument();
  await user.click(button(/^Customers/));
  await user.click(button(/^Kim Lund/));
  expect(screen.getByRole('article')).toHaveTextContent('Stays in the inbox.');
});

it('keeps what was read when the rest fails, and goes on with only that', async () => {
  server.mails = Array.from({ length: 30 }, (_, n) =>
    mail(`b${n}`, 'news@letters.test', 'News', `Offer ${n}`),
  );
  const usual = answers['sort.preview'];
  let left = 2;

  answers['sort.preview'] = (input: never) => {
    if (left-- <= 0) throw new Error('Gmail is tired.');
    return usual(input);
  };
  const user = visit();

  await user.click(screen.getByRole('tab', { name: 'Preview' }));
  expect(await screen.findByText(/Gmail is tired/)).toBeVisible();
  const before = server.did('sort.preview').length;

  answers['sort.preview'] = usual;
  await user.click(button('Try again'));
  await waitFor(() =>
    expect(screen.getAllByText(/^Offer \d+/)).toHaveLength(30),
  );
  expect(server.did('sort.list')).toHaveLength(1);
  // Four at a time, and two of those parts were there already.
  expect(server.did('sort.preview')).toHaveLength(before + 6);
});

it('labels by hand, can take it back, and learns a sender', async () => {
  const user = await openPreview();

  await label(user);
  expect(await screen.findByText('Labelled Customers')).toBeVisible();
  await user.click(button('Undo'));
  expect(button(/^Needs a label/)).toHaveTextContent('1');
  await label(user);
  await user.click(button('Always for mail from else.test'));
  await waitFor(() => expect(server.did('change')).toHaveLength(1));
  const saved = server.did('change')[0] as { set: Record<string, unknown> }[];

  // The first time all eight are saved, for the person's own.
  expect(saved).toHaveLength(8);
  expect(saved[0]).toMatchObject({
    kind: 'label',
    make: true,
    set: {
      key: 'kunder',
      name: 'Customers',
      member: 'sven',
      rules: [{ field: 'from', contains: '@else.test' }],
    },
  });
  expect(server.did('sort.mail')).toEqual([]);
});

it('changes Gmail at once when sorting is on', async () => {
  server.connection = { ...connected, sorts: true };
  const user = await openPreview();

  await label(user);
  expect(
    await screen.findByText('Applied Customers in Gmail. Kept in inbox.'),
  ).toBeVisible();
  expect(server.did('sort.mail')).toEqual([
    { mails: [{ message: 'a3', labels: ['kunder'] }] },
  ]);
});

it('sorts new mail alone unless the mail that is there is ticked, and then says how much leaves', async () => {
  server.labels = defaultLabels().map((label, n) => ({
    ...label,
    id: `l${n}`,
    leaves: label.key === 'nyhetsbrev',
  }));
  const user = await openPreview();

  await user.click(button('Turn on sorting'));
  const dialog = within(await screen.findByRole('dialog'));

  expect(dialog.getByText('Existing mail stays as it is.')).toBeVisible();
  await user.click(
    dialog.getByRole('checkbox', { name: /Label inbox messages now \(2\)/ }),
  );
  expect(dialog.getByText(/^1 will leave the inbox/)).toBeVisible();
  await user.click(dialog.getByRole('button', { name: 'Turn on' }));
  await waitFor(() => expect(server.did('sort.on')).toHaveLength(1));
  expect(server.did('sort.mail')).toEqual([
    {
      mails: [
        { message: 'a1', seen: {}, scores: [] },
        { message: 'a2', seen: {}, scores: [] },
      ],
    },
  ]);
  // Labels that are as they were are not written again.
  expect(server.did('change')).toEqual([]);
});

it('asks Google first when it may only read, and asks the person again when they are back', async () => {
  server.connection = { ...connected, changes: false };
  const user = visit();

  await user.click(button('Turn on sorting'));
  await user.click(await screen.findByRole('button', { name: 'Continue to Google' }));
  expect(server.did('gmail.connect')).toEqual([
    { purpose: 'sort', changes: true },
  ]);
  expect(server.did('sort.on')).toEqual([]);
  // Google sends them back to the page as it is when it loads.
  cleanup();
  server.connection = { ...connected };
  render(<SettingsMailSorting />);
  await user.click(await screen.findByRole('button', { name: 'Turn on' }));
  await waitFor(() => expect(server.did('sort.on')).toHaveLength(1));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('lets a label of one’s own leave the inbox only with an exact rule, and saves it', async () => {
  const user = await openPreview();

  await user.click(button('New label'));
  const panel = within(await screen.findByRole('dialog'));
  const leaves = () => panel.getByRole('radio', { name: 'Leave inbox' });

  expect(leaves()).toHaveAttribute('aria-disabled', 'true');
  await user.type(panel.getByRole('textbox', { name: 'Label name' }), 'Boats');
  await user.type(
    panel.getByRole('textbox', { name: 'Contains' }),
    '@boats.test',
  );
  await waitFor(() => expect(leaves()).not.toHaveAttribute('aria-disabled'));
  expect(await panel.findByText('1 matching message')).toBeVisible();
  await user.click(panel.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(server.did('change')).toHaveLength(1));
  expect(server.did('change')[0]).toHaveLength(9);
});

it('shows what sorting did, takes one back, and lets the person decide what nobody knows', async () => {
  server.connection = { ...connected, sorts: true };
  server.entries = [
    entry({}),
    entry({ id: 'e2', subject: 'Uncertain', state: 'unsure', undoable: false }),
    entry({ id: 'e3', subject: 'Taken back', state: 'undone', undoable: false }),
  ];
  const user = visit();

  expect(screen.getByText('Scope couldn’t confirm 1 change in Gmail.')).toBeVisible();
  await user.click(button(/Ten offers/));
  await user.click(button('Undo'));
  expect(server.did('sort.undo')).toEqual([{ sorted: 'e1' }]);
  await user.click(button(/Uncertain/));
  await user.click(button('Leave as is'));
  expect(server.did('sort.settle')).toEqual([{ sorted: 'e2', undo: false }]);
  await user.click(button(/Taken back/));
  expect(screen.getByText('Scope undid this change in Gmail.')).toBeVisible();
  // What comes later shows without a press.
  act(() => {
    server.entries = [entry({ id: 'e4', subject: 'Just in' }), ...server.entries];
    server.says();
  });
  expect(screen.getByText('Just in')).toBeVisible();
});

it.each([
  ['access', /Google does not let Scope into your Gmail any more/],
  ['forgotten', /Gmail had forgotten how far Scope had come/],
  ['failing', /Scope stopped sorting after a problem/],
])('says why sorting has stopped: %s', (stopped, sentence) => {
  server.connection = {
    ...connected,
    stopped,
    ended_at: stopped === 'access' ? '2026-12-24T08:00:00Z' : null,
  };
  visit();
  expect(screen.getByText('Sorting paused')).toBeVisible();
  expect(screen.getByText(sentence)).toBeVisible();
  // Turning it on would only be refused.
  expect(
    screen.queryAllByRole('button', { name: 'Reconnect Gmail' }),
  ).toHaveLength(stopped === 'access' ? 1 : 0);
});

it('pauses, disconnects, and says what the server refuses', async () => {
  server.connection = { ...connected, sorts: true };
  const user = visit();

  await user.click(button('Pause'));
  await user.click(await screen.findByRole('button', { name: 'Pause sorting' }));
  expect(server.did('sort.off')).toHaveLength(1);
  server.refuses = 'It is under way right now.';
  await user.click(button(/sven@example.test/));
  await user.click(await screen.findByText('Disconnect Gmail'));
  await user.click(await screen.findByRole('button', { name: 'Disconnect Gmail' }));
  expect(await screen.findByText('It is under way right now.')).toBeVisible();
  server.refuses = '';
});

import { TextDecoderStream } from 'node:stream/web';
import { SettingsMailSorting } from '~/pages/settings/accounts/SettingsMailSorting';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getExampleReview } from '@/settings/mail-sorting/getExampleReview';
import { MailSortingPreview } from '@/settings/mail-sorting/MailSortingPreview';
import { useMailSorting } from '@/settings/mail-sorting/useMailSorting';

// Base UI forwards checkbox clicks to the input with a PointerEvent.
Object.assign(globalThis, {
  PointerEvent: globalThis.PointerEvent ?? MouseEvent,
});

const preview = (automatic = false, sorted = false, queue = false) => {
  const review = { ...getExampleReview(), previewId: 'fixture' };
  if (queue)
    review.mails[0] = { ...review.mails[0], labels: [], outcome: 'undecided' };
  if (automatic) review.mails[1].fromAddress = 'test@HOTMAIL.se';
  review.mails[2].alreadySorted = sorted;
  review.labels[5].action = 'skipInbox';
  const status = { available: true, canLabel: true, automatic };
  const Inbox = () => (
    <MailSortingPreview review={review} controls={useMailSorting(status)} />
  );
  render(<Inbox />);
  return { review, user: userEvent.setup() };
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const shows = async (text: string | RegExp) =>
  expect(await screen.findByText(text)).toBeVisible();
const customer = () =>
  screen.findByRole('button', { name: /^Customers/, pressed: false });
const response = (data: object) => ({ ok: true, json: async () => data });
const reply = (review: object) => {
  const fetch = jest.fn().mockResolvedValue(response(review));
  Object.assign(globalThis, { fetch });
  const body = (index = 0) => JSON.parse(fetch.mock.calls[index][1].body);
  const rules = (index = 0) => body(index).config.labels[0].when;
  return { fetch, body, rules };
};

it('explains a label by what the mail is before saying who sent it, for a CRM contact too', async () => {
  const review = { ...getExampleReview(), previewId: 'fixture' };
  const first = review.mails[0];
  first.evidence.facts = { sender: 'contact' };
  first.why = { ...first.why, what: 'invoice' };
  const Inbox = () => (
    <MailSortingPreview
      review={review}
      controls={useMailSorting({ available: true })}
    />
  );
  render(<Inbox />);
  await userEvent.setup().click(button(/^(?!Change label).*Plan for March/));
  const article = screen.getByRole('article');
  expect(article).toHaveTextContent('this concerns a payment.');
  expect(article).not.toHaveTextContent('a contact in the CRM');
});

it.each(['prospect', 'contact', 'customer', 'correspondent'])(
  'explains a known %s without inventing a relationship',
  async (sender) => {
    const review = { ...getExampleReview(), previewId: 'fixture' };
    const first = review.mails[0];
    first.held = 'known';
    first.evidence.facts = { sender };
    review.labels[0].action = 'skipInbox';
    const Inbox = () => (
      <MailSortingPreview
        review={review}
        controls={useMailSorting({ available: true })}
      />
    );
    render(<Inbox />);
    await userEvent.setup().click(button(/^(?!Change label).*Plan for March/));
    const article = screen.getByRole('article');
    if (sender === 'prospect' || sender === 'contact') {
      expect(article).not.toHaveTextContent('a customer wrote to you.');
      expect(article).toHaveTextContent('a contact in the CRM');
    }
    if (sender === 'correspondent')
      expect(article).toHaveTextContent('You have written to this sender.');
    else expect(article).toHaveTextContent('The sender is in the CRM.');
  },
);
it('filters by label, explains a reply and offers to teach a correction once', async () => {
  const { user, review } = preview(false, true);
  await user.click(button(/^Notifications/));
  expect(screen.queryByText(/Plan for March/)).not.toBeInTheDocument();
  await user.click(button(/^Taskboard.*Order test devices/));
  expect(screen.getByText(/Someone may be asking/)).toBeVisible();
  await user.click(button(/^Change label for .*Order test devices/));
  await user.click(await customer());
  const labels = ['kunder'];
  const mails = review.mails.map((m, i) =>
    i < 4 ? { ...m, labels, skipsInbox: i > 0 } : m,
  );
  const { rules } = reply({ ...review, mails });
  await user.click(button('Always for mail from taskboard.example'));
  await shows(/1 labelled Customers · 1 leaving/);
  expect(button(/^Customers/)).toHaveTextContent('4');
  expect(rules()).toEqual([{ field: 'from', contains: '@taskboard.example' }]);
  expect(screen.queryByText(/Always for mail/)).not.toBeInTheDocument();
});

it('waits for permission to skip the inbox and shows the new matches while editing', async () => {
  const { user, review } = preview();
  await user.click(button('Edit Customers'));
  const leave = () => screen.getByRole('radio', { name: 'Leave inbox' });
  expect(leave()).toHaveAttribute('aria-disabled', 'true');
  const { fetch } = reply({
    ...review,
    labels: review.labels.map((label) => ({ ...label, canSkipInbox: true })),
    mails: review.mails.map((mail) => ({ ...mail, labels: ['kunder'] })),
  });
  await user.click(button('Add rule'));
  await user.type(screen.getByLabelText('Contains'), 'example');
  await shows(/Order test devices/);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(leave()).not.toHaveAttribute('aria-disabled', 'true');
});

it('applies a live correction in Gmail and keeps the project label second', async () => {
  const { user, review } = preview(true);
  const { fetch, body, rules } = reply({ available: true, automatic: true });
  await user.click(button(/^Taskboard.*Order test devices/));
  await user.click(button(/^Change label for .*Order test devices/));
  await user.click(await customer());
  await shows(/Applied Customers in Gmail/);
  expect(body()).toMatchObject({
    action: 'correct',
    labels: ['kunder', 'project'],
  });
  fetch.mockResolvedValueOnce(response(review));
  await user.click(button('Always for mail from test@HOTMAIL.se'));
  await shows(/New mail from test@HOTMAIL.se gets Customers/);
  expect(rules(1)).toEqual([{ field: 'from', contains: 'test@HOTMAIL.se' }]);
});

it('moves without opening, filters labels and advances to the next decision', async () => {
  const { user } = preview(false, false, true);
  await user.click(button(/^Needs a label/));
  await user.keyboard('jj');
  const next = button(/spring event/);
  expect(next).toHaveFocus();
  expect(screen.queryByRole('article')).toBeNull();
  await user.keyboard('k{Enter}');
  expect(screen.getByRole('article')).toBeVisible();
  await user.keyboard('{Escape}l');
  await user.type(await screen.findByRole('searchbox'), 'finan{Enter}');
  await waitFor(() => expect(next).toHaveFocus());
  expect(screen.getByText('Labelled Finance')).toBeVisible();
  await user.keyboard('l');
  await user.type(await screen.findByRole('searchbox'), '1');
  expect(await screen.findByText(/All caught up/)).toBeVisible();
  const sender = 'elin.sjo@fastmail.example';
  expect(button('Always for mail from ' + sender)).toBeVisible();
  await user.click(button('Undo'));
  expect(button(/spring event/)).toBeVisible();
  expect(button(/^Needs a label 1$/)).toBeVisible();
});

it('adds a new label with an empty name and decides nothing until a rule changes', async () => {
  const { user } = preview();
  const { fetch } = reply({});
  await user.click(button('New label'));
  const name = screen.getByLabelText('Label name');
  expect(name).toHaveValue('');
  expect(name).toHaveAttribute('placeholder', 'e.g. Project Halden');
  expect(screen.queryByRole('alert')).toBeNull();
  await user.type(name, 'Halden');
  await act(async () => new Promise((resolve) => setTimeout(resolve, 300)));
  expect(fetch).not.toHaveBeenCalled();
  await user.click(button('Cancel'));
  await user.click(button('Edit Customers'));
  await user.type(screen.getByLabelText('Label name'), ' AB');
  await act(async () => new Promise((resolve) => setTimeout(resolve, 300)));
  expect(fetch).not.toHaveBeenCalled();
});

jest.mock('@/settings/components/layout/SettingsPageLayout', () => ({
  SettingsPageLayout: ({
    children,
    actionButton,
  }: React.PropsWithChildren<{ actionButton: React.ReactNode }>) => (
    <>
      {actionButton}
      {children}
    </>
  ),
}));
jest.mock('@/ui/utilities/state/jotai/hooks/useAtomStateValue', () => ({
  useAtomStateValue: () => ({
    userWorkspaceId: 'seller',
    data: { clientConfig: { isMailSortingConfigured: true } },
  }),
}));

const stream = () => {
  Object.assign(globalThis, { TextDecoderStream });
  let input: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      input = controller;
    },
  });
  const { labels, mails } = getExampleReview();
  const write = (...values: object[]) => {
    const bytes = new TextEncoder().encode(
      values.map((value) => JSON.stringify(value) + '\n').join(''),
    );
    input.enqueue(bytes.slice(0, 7));
    input.enqueue(bytes.slice(7));
  };
  return {
    response: { ok: true, body },
    start: () => write({ labels }, { total: mails.length }),
    rows: (from: number, to: number) =>
      write(...mails.slice(from, to).map((mail) => ({ mail }))),
    summary: () => write({ previewId: 'full', unasked: [], unread: 0 }),
    finish: (unread = 0) => {
      write({ previewId: 'full', unasked: [], unread });
      input.close();
    },
    fail: (broken: boolean) => {
      if (broken) input.error(new Error('interrupted'));
      else {
        write({ failed: true });
        input.close();
      }
    },
  };
};
const state = (account = 'seller', automatic = false, revision?: string) => ({
  account,
  available: true,
  automatic,
  canLabel: true,
  revision,
});
const statusResponse = (account = 'seller', automatic = false) =>
  response(state(account, automatic));
const tab = (name: RegExp) => screen.getByRole('tab', { name });
const visit = async (account = 'seller', automatic = false) => {
  const read = stream();
  const fetch = jest
    .fn()
    .mockResolvedValueOnce(statusResponse(account, automatic))
    .mockResolvedValueOnce(read.response);
  Object.assign(globalThis, { fetch });
  const page = render(<SettingsMailSorting />, { reactStrictMode: true });
  expect(fetch).not.toHaveBeenCalled();
  await userEvent
    .setup()
    .click(await screen.findByRole('button', { name: 'Preview inbox' }));
  return { page, fetch, read };
};
const dialog = () => screen.getByRole('dialog');
afterEach(() => {
  jest.restoreAllMocks();
  sessionStorage.clear();
});
const cached = 'mail-sorting.preview';
const complete = async (automatic = false) => {
  const view = await visit('seller', automatic);
  view.read.start();
  view.read.rows(0, 15);
  view.read.finish();
  await shows('Read just now');
  return view;
};
const calls = (fetch: jest.Mock) =>
  fetch.mock.calls.map(([, init]) => JSON.parse(init.body).action ?? 'preview');

it('reads mail once on request, keeps focus and the open mail until the last line, and aborts on unmount', async () => {
  const user = userEvent.setup();
  const { page, fetch, read } = await visit();
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  expect(
    page.container.querySelectorAll('[aria-busy=true] [aria-hidden=true]')
      .length,
  ).toBeGreaterThan(1);
  expect(screen.getByText('Reading your inbox…')).toBeVisible();
  page.rerender(<SettingsMailSorting />);
  read.start();
  read.rows(0, 2);
  await shows('Reading · 2 of 15');
  const message = button(/^Taskboard.*Order test devices/);
  await user.keyboard('jj{Enter}');
  expect(message).toHaveFocus();
  const article = screen.getByRole('article');
  read.rows(2, 15);
  await shows('Reading · 15 of 15');
  expect(article).toBeVisible();
  expect(message).toHaveFocus();
  read.finish();
  await shows('Read just now');
  expect(article).toBeVisible();
  expect(message).toHaveFocus();
  expect(fetch.mock.calls.map(([, init]) => JSON.parse(init.body))).toEqual([
    { action: 'status' },
    { account: 'seller', automatic: false },
  ]);
  page.unmount();
  expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
});

it('shows undecided mail as a disabled Choose label while reading, never as No label', async () => {
  const { read } = await visit();
  read.start();
  read.rows(0, 11);
  await shows('Reading · 11 of 15');
  const pick = button('Choose label');
  expect(pick).toBeDisabled();
  expect(screen.queryByText('No label', { selector: '.none' })).toBeNull();
  read.rows(11, 15);
  read.finish();
  await shows('Read just now');
  expect(button(/^Change label for Hi$/)).toBeEnabled();
});

it('offers existing mail only once the whole inbox is read', async () => {
  const user = userEvent.setup();
  const { read } = await visit();
  read.start();
  read.rows(0, 15);
  read.summary();
  await shows('Reading · 15 of 15');
  await user.click(button('Turn on sorting'));
  expect(dialog()).not.toHaveTextContent('Label inbox messages now');
  await user.click(button('Cancel'));
  read.fail(false);
  await shows(/Could not read the rest/);
  expect(button('Try again')).toBeVisible();
  expect(sessionStorage.getItem(cached)).toBeNull();
});

it('keeps existing mail untouched unless the seller selects it and shows the leaving count', async () => {
  await complete();
  const user = userEvent.setup();
  await user.click(button('Turn on sorting'));
  await shows(/Label inbox messages now \(13\)/);
  expect(screen.getByText('Existing mail stays as it is.')).toBeVisible();
  const inbox = screen.getByRole('checkbox', {
    name: /Label inbox messages now/,
  });
  expect(inbox).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Sort new mail' })).toBeChecked();
  await user.click(inbox);
  expect(screen.getByText(/2 will leave the inbox/)).toBeVisible();
  expect(button('Turn on')).toBeEnabled();
});

it.each([true, false])(
  'keeps mail after an interrupted stream (broken %s) and retries once',
  async (broken) => {
    const user = userEvent.setup();
    const { fetch, read } = await visit();
    read.start();
    read.rows(0, 6);
    await shows('Reading · 6 of 15');
    await user.click(button(/^Taskboard.*Order test devices/));
    const article = screen.getByRole('article');
    read.fail(broken);
    await shows(
      'Could not read the rest of your mail. Nothing changed in Gmail.',
    );
    expect(button(/^Inbox 6$/)).toBeVisible();
    const next = stream();
    fetch
      .mockResolvedValueOnce(statusResponse())
      .mockResolvedValueOnce(next.response);
    await user.click(button('Try again'));
    expect(article).toBeVisible();
    next.start();
    next.rows(0, 1);
    await act(async () => new Promise(requestAnimationFrame));
    expect(article).toBeVisible();
    next.rows(1, 14);
    next.finish(1);
    await shows('1 mail could not be read and is not shown.');
    expect(button(/^Inbox 14$/)).toBeVisible();
    expect(article).toBeVisible();
    expect(calls(fetch)).toEqual(['status', 'preview', 'status', 'preview']);
  },
);

it.each([true, false])(
  'does not claim completion with an empty queue and missing mail (failed %s)',
  async (failed) => {
    const { read, fetch } = await visit();
    read.start();
    read.rows(0, 2);
    if (failed) read.fail(false);
    else read.finish(13);
    await shows(
      failed ? /Could not read the rest/ : /13 mails could not be read/,
    );
    await userEvent.setup().click(button(/^Needs a label/));
    await shows('No matching messages.');
    expect(screen.queryByText(/All caught up/)).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    const next = stream();
    fetch
      .mockResolvedValueOnce(statusResponse())
      .mockResolvedValueOnce(next.response);
    await userEvent.setup().click(button(failed ? 'Try again' : 'Refresh'));
    expect(calls(fetch)).toEqual(['status', 'preview', 'status', 'preview']);
  },
);

it('offers one new preview if no messages arrived', async () => {
  const { fetch, read } = await visit();
  read.start();
  read.fail(false);
  await shows('Could not read your mail. Nothing changed in Gmail.');
  const next = stream();
  fetch
    .mockResolvedValueOnce(statusResponse())
    .mockResolvedValueOnce(next.response);
  await userEvent.setup().click(button('Try again'));
  next.start();
  next.rows(0, 12);
  next.finish(3);
  await shows('3 mails could not be read and are not shown.');
  expect(calls(fetch)).toEqual(['status', 'preview', 'status', 'preview']);
});

it('cancels the current stream when leaving mid-read', async () => {
  const { page, fetch, read } = await visit();
  read.start();
  read.rows(0, 1);
  await shows('Reading · 1 of 15');
  page.unmount();
  expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
  read.fail(true);
});

it('uses one status and no preview on reload, ignores focus and makes one new read on Refresh', async () => {
  (await complete()).page.unmount();
  const now = Date.now();
  jest.spyOn(Date, 'now').mockReturnValue(now + 180_000);
  const { fetch, read } = await visit();
  await shows('Read 3 min ago');
  expect(button(/^Inbox 15$/)).toBeVisible();
  expect(button(/^Taskboard.*Order test devices/)).toBeVisible();
  window.dispatchEvent(new Event('focus'));
  document.dispatchEvent(new Event('visibilitychange'));
  expect(calls(fetch)).toEqual(['status']);
  fetch
    .mockReset()
    .mockResolvedValueOnce(statusResponse())
    .mockResolvedValueOnce(read.response);
  await userEvent.setup().click(button('Refresh'));
  read.start();
  read.rows(0, 2);
  await shows('Reading · 2 of 15');
  expect(calls(fetch)).toEqual(['status', 'preview']);
  expect(sessionStorage.getItem(cached)).toBeNull();
});
it('discards a saved preview when the member loses access to sender facts', async () => {
  (await complete()).page.unmount();
  const saved = JSON.parse(sessionStorage.getItem(cached) ?? 'null');
  sessionStorage.setItem(
    cached,
    JSON.stringify({ ...saved, factsScope: 'previous' }),
  );
  const { fetch } = await visit();
  await waitFor(() => expect(calls(fetch)).toEqual(['status', 'preview']));
  expect(sessionStorage.getItem(cached)).toBeNull();
});
it.each(['expired', 'another account', 'malformed', 'sorting changed'])(
  'reads once when saved mail is %s',
  async (reason) => {
    (await complete()).page.unmount();
    if (reason === 'expired')
      jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 600_000);
    if (reason === 'malformed') sessionStorage.setItem(cached, '{');
    const { fetch } = await visit(
      reason === 'another account' ? 'other' : 'seller',
      reason === 'sorting changed',
    );
    await waitFor(() => expect(calls(fetch)).toEqual(['status', 'preview']));
    expect(sessionStorage.getItem(cached)).toBeNull();
  },
);
it.each([
  { mails: [null] },
  { mails: [{ ...getExampleReview().mails[0], evidence: { mail: null } }] },
  {
    mails: [
      { ...getExampleReview().mails[0], evidence: { mail: { id: 'another' } } },
    ],
  },
  { mails: [{ ...getExampleReview().mails[0], why: { by: null } }] },
  { mails: [{ ...getExampleReview().mails[0], evidence: null }] },
  { labels: [null] },
  { config: { labels: [{ ...getExampleReview().labels[0], when: [null] }] } },
  { unasked: [null] },
])('drops damaged session data before rendering %#', async (damage) => {
  (await complete()).page.unmount();
  const saved = JSON.parse(sessionStorage.getItem(cached) ?? 'null');
  if ('mails' in damage && damage.mails) saved.total = damage.mails.length;
  sessionStorage.setItem(cached, JSON.stringify({ ...saved, ...damage }));
  const { fetch } = await visit();
  await waitFor(() => expect(calls(fetch)).toEqual(['status', 'preview']));
  expect(sessionStorage.getItem(cached)).toBeNull();
});
it('keeps corrections through reload without another read', async () => {
  const user = userEvent.setup();
  const { page, fetch } = await complete();
  await user.click(button(/^Change label for .*Order test devices/));
  await user.click(await customer());
  await shows('Labelled Customers');
  const before = button(/^Customers/).textContent;
  page.unmount();
  expect(calls(fetch)).toEqual(['status', 'preview']);
  const next = await visit();
  await shows('Refresh');
  expect(button(/^Customers/)).toHaveTextContent(before ?? '');
  await user.click(button(/^Customers/));
  expect(button(/^Taskboard.*Order test devices/)).toBeVisible();
  expect(calls(next.fetch)).toEqual(['status']);
});
it.each([false, true])(
  'does not keep a read with omitted mail or an interrupted stream (failed %s)',
  async (failed) => {
    const { read, page } = await visit();
    read.start();
    read.rows(0, 12);
    if (failed) read.fail(false);
    else read.finish(3);
    await shows(
      failed ? /Could not read the rest/ : /3 mails could not be read/,
    );
    page.unmount();
    expect(sessionStorage.getItem(cached)).toBeNull();
    const { fetch } = await visit();
    await waitFor(() => expect(calls(fetch)).toEqual(['status', 'preview']));
  },
);
it.each(['getItem', 'setItem', 'removeItem'] as const)(
  'still shows a complete preview if storage throws on %s',
  async (method) => {
    jest.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new Error('unavailable');
    });
    const { fetch } = await complete();
    expect(button(/^Inbox 15$/)).toBeVisible();
    expect(calls(fetch)).toEqual(['status', 'preview']);
  },
);
it('forgets a rejected preview without an automatic retry', async () => {
  const { fetch } = await complete(true);
  fetch
    .mockResolvedValueOnce({ ok: false, status: 409 })
    .mockResolvedValueOnce(statusResponse('seller', true));
  const user = userEvent.setup();
  await user.click(button(/^Change label for .*Order test devices/));
  await user.click(await customer());
  await shows(/Could not complete the request/);
  expect(sessionStorage.getItem(cached)).toBeNull();
  expect(calls(fetch)).toEqual(['status', 'preview', 'correct', 'status']);
});
it('keeps the open preview and its saved copy when a live correction fails', async () => {
  const { fetch } = await complete(true);
  fetch
    .mockResolvedValueOnce({ ok: false, status: 503 })
    .mockResolvedValueOnce(statusResponse('seller', true));
  const user = userEvent.setup();
  await user.click(button(/^Change label for .*Order test devices/));
  await user.click(await customer());
  await shows(/Could not complete the request/);
  expect(button(/^Taskboard.*Order test devices/)).toBeVisible();
  expect(tab(/Preview/)).toHaveAttribute('aria-selected', 'true');
  expect(sessionStorage.getItem(cached)).not.toBeNull();
  expect(calls(fetch)).toEqual(['status', 'preview', 'correct', 'status']);
});
it.each([
  [400, 'seller'],
  [409, 'seller'],
  [409, 'other'],
  [503, 'other'],
] as const)(
  'discards the open list after start fails with %s and status names %s',
  async (status, account) => {
    const { fetch, page } = await complete();
    fetch
      .mockResolvedValueOnce({ ok: false, status })
      .mockResolvedValueOnce(statusResponse(account));
    const user = userEvent.setup();
    await user.click(button('Turn on sorting'));
    await user.click(
      screen.getByRole('checkbox', { name: /Label inbox messages now/ }),
    );
    await user.click(button('Turn on'));
    await shows(/Could not complete the request/);
    expect(screen.queryByText(/Order test devices/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Change label/ })).toBeNull();
    if (account === 'other') {
      expect(button('other')).toBeVisible();
      expect(tab(/Activity/)).toHaveAttribute('aria-selected', 'true');
    } else expect(button('Refresh')).toBeVisible();
    expect(sessionStorage.getItem(cached)).toBeNull();
    expect(calls(fetch)).toEqual(['status', 'preview', 'start', 'status']);
    page.unmount();
    const next = await visit();
    await waitFor(() =>
      expect(calls(next.fetch)).toEqual(['status', 'preview']),
    );
  },
);
const refuseRule = async (fetch: jest.Mock) => {
  const user = userEvent.setup();
  await user.click(button('Edit Customers'));
  await user.click(button('Add rule'));
  await user.type(screen.getByLabelText('Contains'), '@acme.test');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(calls(fetch)).toEqual(['status', 'preview', 'decide']);
  return user;
};
it('discards the open list when a decision is refused', async () => {
  const { fetch } = await complete();
  fetch.mockResolvedValueOnce({ ok: false, status: 409 });
  await refuseRule(fetch);
  expect(screen.queryByText(/Order test devices/)).toBeNull();
  expect(button('Refresh')).toBeVisible();
  expect(sessionStorage.getItem(cached)).toBeNull();
});
it.each([false, true])(
  'reloads the account and sorting state before Refresh after a rejected edit (automatic %s)',
  async (automatic) => {
    const { fetch } = await complete();
    const next = stream();
    fetch
      .mockResolvedValueOnce({ ok: false, status: 409 })
      .mockResolvedValueOnce(statusResponse('other', automatic))
      .mockResolvedValueOnce(next.response);
    const user = await refuseRule(fetch);
    expect(JSON.parse(fetch.mock.calls[2][1].body).account).toBe('seller');
    await user.click(button('Refresh'));
    await shows('Preview inbox');
    expect(calls(fetch)).toEqual(['status', 'preview', 'decide', 'status']);
    await user.click(button('Preview inbox'));
    next.start();
    next.rows(0, 15);
    next.finish();
    await shows('Read just now');
    expect(JSON.parse(fetch.mock.calls[4][1].body)).toEqual({
      account: 'other',
      automatic,
    });
    expect(button('other')).toBeVisible();
    expect(screen.queryByText('seller')).toBeNull();
    if (automatic) expect(screen.queryByText('Turn on sorting')).toBeNull();
    else {
      await user.click(button('Turn on sorting'));
      expect(dialog()).toHaveTextContent('other');
    }
  },
);
it('clears partial rows when Refresh finds another account', async () => {
  const { read, fetch } = await visit();
  read.start();
  read.rows(0, 2);
  read.fail(false);
  await shows(/Could not read the rest/);
  fetch.mockResolvedValueOnce(statusResponse('other'));
  await userEvent.setup().click(button('Try again'));
  expect(button('other')).toBeVisible();
  expect(screen.queryByText(/Order test devices/)).toBeNull();
  expect(calls(fetch)).toEqual(['status', 'preview', 'status']);
});
it('turns on new mail by default without sending the old messages', async () => {
  const { fetch } = await complete();
  fetch.mockResolvedValueOnce(statusResponse('seller', true));
  const user = userEvent.setup();
  await user.click(button('Turn on sorting'));
  await user.click(button('Turn on'));
  await shows(/Sorting is on\. New mail is checked every five minutes/);
  expect(sessionStorage.getItem(cached)).toBeNull();
  expect(calls(fetch)).toEqual(['status', 'preview', 'incoming']);
  const body = JSON.parse(fetch.mock.calls[2][1].body);
  expect(body.config.labels.length).toBeGreaterThan(0);
  expect(body).not.toHaveProperty('mails');
  expect(tab(/Activity/)).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByText('Watching for new mail')).toBeVisible();
});

it('can start with labels only after an unreadable inbox, without another read', async () => {
  const { fetch, read } = await visit();
  read.fail(false);
  await shows('Could not read your mail. Nothing changed in Gmail.');
  fetch.mockResolvedValueOnce(statusResponse('seller', true));
  const user = userEvent.setup();
  await user.click(button('Turn on sorting'));
  expect(dialog()).toHaveTextContent('Existing mail stays as it is.');
  expect(screen.queryByText(/Label inbox messages now/)).toBeNull();
  await user.click(button('Turn on'));
  await shows(/even with Scope closed/);
  expect(calls(fetch)).toEqual(['status', 'preview', 'incoming']);
  const body = JSON.parse(fetch.mock.calls[2][1].body);
  expect(body.account).toBe('seller');
  expect(body.config.labels).toHaveLength(8);
  expect(
    body.config.labels.every((l: { action: string }) => l.action === 'label'),
  ).toBe(true);
});

it('re-decides saved settings from evidence and keeps the new list without another read', async () => {
  const user = userEvent.setup();
  const { page, fetch } = await complete(true);
  const review = getExampleReview();
  const changed = {
    ...review,
    mails: review.mails.map((m) => ({ ...m, labels: ['kunder'] })),
  };
  fetch
    .mockResolvedValueOnce(response(changed))
    .mockResolvedValueOnce(statusResponse('seller', true));
  await user.click(button('Edit Customers'));
  await user.type(screen.getByLabelText('Label name'), ' 2');
  await user.click(button('Save'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await shows('Saved “Customers 2”');
  expect(calls(fetch)).toEqual(['status', 'preview', 'decide', 'save']);
  expect(JSON.parse(fetch.mock.calls[2][1].body).mails).toEqual(
    review.mails.map((m) => m.evidence),
  );
  page.unmount();
  const next = await visit('seller', true);
  await shows('Refresh');
  expect(button(/^Customers 2 15$/)).toBeVisible();
  expect(calls(next.fetch)).toEqual(['status']);
});

it.each([
  ['succeeds', 'preview'],
  ['is refused', 'decide'],
])(
  'decides a label edited in Labels from the saved mail when the preview reopens and %s',
  async (_, fallback) => {
    const user = userEvent.setup();
    const read = stream();
    const fetch = jest
      .fn()
      .mockResolvedValueOnce(response(state('seller', false, 'r1')))
      .mockResolvedValueOnce(read.response);
    Object.assign(globalThis, { fetch });
    render(<SettingsMailSorting />);
    await user.click(
      await screen.findByRole('button', { name: 'Preview inbox' }),
    );
    read.start();
    read.rows(0, 15);
    read.finish();
    await shows('Read just now');
    await user.click(tab(/Labels/));
    await user.click(button(/^Customers/));
    await user.click(button('Add rule'));
    await user.type(screen.getByLabelText('Contains'), '@acme.test');
    fetch.mockImplementationOnce(async (_url, init) =>
      response({
        ...state('seller', false, 'r2'),
        config: JSON.parse(init.body).config,
      }),
    );
    await user.click(button('Save'));
    await shows('Saved “Customers”');
    const review = getExampleReview();
    const decided = {
      ...review,
      mails: review.mails.map((m) => ({ ...m, labels: ['kunder'] })),
    };
    const next = stream();
    if (fallback === 'decide')
      fetch
        .mockResolvedValueOnce({ ok: false, status: 409 })
        .mockResolvedValueOnce(response(state('seller', false, 'r2')))
        .mockResolvedValueOnce(next.response);
    else fetch.mockResolvedValueOnce(response(decided));
    await user.click(tab(/Preview/));
    if (fallback === 'decide') {
      await waitFor(() =>
        expect(calls(fetch)).toEqual([
          'status',
          'preview',
          'save',
          'decide',
          'status',
          'preview',
        ]),
      );
      next.start();
      next.rows(0, 15);
      next.finish();
      await shows('Read just now');
      return;
    }
    await waitFor(() => expect(button(/^Customers 15$/)).toBeVisible());
    expect(calls(fetch)).toEqual(['status', 'preview', 'save', 'decide']);
    const body = JSON.parse(fetch.mock.calls[3][1].body);
    expect(body).toMatchObject({
      action: 'decide',
      previewId: 'full',
      revision: 'r2',
      ask: false,
    });
    expect(body.mails).toEqual(review.mails.map((m) => m.evidence));
    expect(body.config.labels[0].when).toEqual([
      { field: 'from', contains: '@acme.test' },
    ]);
  },
);

it('pauses from the status bar and disconnects from the account menu, forgetting saved mail', async () => {
  const user = userEvent.setup();
  const { fetch } = await complete(true);
  fetch.mockResolvedValueOnce(response({ available: true, account: 'seller' }));
  await user.click(button('Pause'));
  await user.click(
    within(dialog()).getByRole('button', { name: 'Pause sorting' }),
  );
  await waitFor(() =>
    expect(tab(/Activity/)).toHaveAttribute('aria-selected', 'true'),
  );
  expect(sessionStorage.getItem(cached)).toBeNull();
  fetch.mockResolvedValueOnce(response({ available: true }));
  await user.click(button('seller'));
  await user.click(await screen.findByText('Disconnect Gmail'));
  await user.click(button('Disconnect Gmail'));
  await shows('Connect Gmail');
  expect(calls(fetch)).toEqual(['status', 'preview', 'stop', 'disconnect']);
});

const entry = {
  sender: 'Eden <eden@acme.test>',
  subject: 'New brief',
  threadId: 'aa',
  labels: ['Customers', 'Juniper'],
  labelKeys: ['kunder', 'juniper'],
  at: new Date().toISOString(),
  id: '84',
  archived: false,
  undone: null,
  undoable: true,
  source: 'incoming',
  why: { who: 'customer', what: null, by: { kunder: 'kind', juniper: 'rule' } },
};
const account = 'seller@example.test';
const live = (entries: object[] = [entry], more = false) => ({
  available: true,
  account,
  automatic: true,
  canLabel: true,
  connectionId: 'fixture',
  revision: 'r1',
  history: { entries, more },
});

it('opens, searches and refreshes the private history without reading Gmail', async () => {
  const user = userEvent.setup();
  const earlier = {
    ...entry,
    id: '83',
    subject: 'Friday update',
    archived: true,
    undone: true,
  };
  const { fetch, body } = reply(live([entry], true));
  const page = render(<SettingsMailSorting />, { reactStrictMode: true });
  await shows('New brief');
  expect(within(button(/New brief/)).getByText('Juniper')).toBeVisible();
  expect(screen.getByText('Inbox')).toBeVisible();
  await user.click(button(/New brief/));
  expect(screen.getByText('it matches your rule.')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Open in Gmail' })).toHaveAttribute(
    'href',
    'https://mail.google.com/mail/u/?authuser=seller%40example.test#all/aa',
  );
  await user.click(button('Refresh history'));
  await user.click(tab(/Labels/));
  await user.click(tab(/Activity/));
  await user.type(screen.getByRole('searchbox'), 'friday');
  expect(screen.queryByText('New brief')).toBeNull();
  await shows('No matches in the latest loaded messages.');
  expect(calls(fetch)).toEqual(['status', 'status']);
  fetch.mockResolvedValueOnce(response({ entries: [earlier], more: false }));
  await user.click(button('Load earlier activity'));
  await shows('Friday update');
  expect(screen.getByText('Undone')).toBeVisible();
  expect(body(2)).toEqual({
    action: 'history',
    account,
    connectionId: 'fixture',
    before: '84',
  });
  page.unmount();
  fetch.mockResolvedValueOnce(statusResponse());
  render(<SettingsMailSorting />);
  await shows('Sorting is paused');
  expect(calls(fetch)).toEqual(['status', 'status', 'history', 'status']);
});

it('renders history written before labels were keyed and explained', async () => {
  const user = userEvent.setup();
  const legacy = {
    sender: '"news@cloudhost.example" <>',
    subject: 'Updates to our terms',
    labels: ['Newsletters', 'Gone label'],
    at: new Date().toISOString(),
    id: '7',
    archived: true,
    undone: null,
    source: 'incoming',
  };
  reply(live([legacy]));
  render(<SettingsMailSorting />);
  await shows('Updates to our terms');
  expect(screen.getByText('news@cloudhost.example')).toBeVisible();
  await user.click(button(/Updates to our terms/));
  expect(screen.getAllByText('Gone label').length).toBeGreaterThan(1);
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  expect(screen.queryByText(/matches your/)).toBeNull();
  // Empty angle brackets carry no address, so a display name looking like one must not become a rule.
  expect(
    screen.queryByRole('button', { name: 'Always label sender…' }),
  ).toBeNull();
});

it('checks for new mail on request and says what changed', async () => {
  const user = userEvent.setup();
  const { fetch, body } = reply(live());
  render(<SettingsMailSorting />);
  await shows('New brief');
  const fresh = { ...entry, id: '85', subject: 'Second brief' };
  fetch.mockResolvedValueOnce(
    response({ ...live([fresh, entry]), checkedAt: Date.now() }),
  );
  await user.click(button('Check now'));
  await shows('Sorted 1 new message');
  await shows('Second brief');
  expect(body(1)).toEqual({
    action: 'checkNow',
    account,
    connectionId: 'fixture',
  });
  expect(screen.getByText('Sorting new mail')).toBeVisible();
  expect(calls(fetch)).toEqual(['status', 'checkNow']);
});

it('undoes one message without pausing sorting and keeps bulk undo behind the account menu', async () => {
  const user = userEvent.setup();
  const { fetch, body } = reply({ ...live(), undoCount: 3 });
  render(<SettingsMailSorting />);
  await user.click(await screen.findByRole('button', { name: /New brief/ }));
  fetch.mockResolvedValueOnce(
    response({
      ...live([{ ...entry, undone: true, undoable: false }]),
      undoCount: 2,
    }),
  );
  await user.click(button('Undo'));
  await shows('Undone. Sorting keeps running.');
  expect(body(1)).toEqual({
    action: 'undoEntry',
    entry: '84',
    account,
    connectionId: 'fixture',
  });
  expect(screen.getByText('Sorting new mail')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  fetch.mockResolvedValueOnce(
    response({ ...live(), automatic: false, undoCount: 0 }),
  );
  await user.click(button(account));
  await user.click(await screen.findByText(/Undo all sorting \(2\)/));
  await user.click(
    within(dialog()).getByRole('button', { name: 'Undo all sorting' }),
  );
  await shows(/Sorting paused and Scope’s changes were undone/);
  expect(calls(fetch)).toEqual(['status', 'undoEntry', 'undo']);
});

it.each([
  ['Eden <eden@acme.test>', '@acme.test'],
  ['Sam <sam@gmail.com>', 'sam@gmail.com'],
])('teaches a label for every message from %s', async (sender, contains) => {
  const user = userEvent.setup();
  const { fetch, body } = reply(live([{ ...entry, sender }]));
  render(<SettingsMailSorting />);
  await user.click(await screen.findByRole('button', { name: /New brief/ }));
  fetch.mockImplementationOnce(async (_url, init) =>
    response({
      ...live([{ ...entry, sender }]),
      config: JSON.parse(init.body).config,
    }),
  );
  await user.click(button('Always label sender…'));
  await user.click(await screen.findByRole('button', { name: 'Customers' }));
  await shows(`New mail from ${contains} gets Customers`);
  expect(body(1).action).toBe('save');
  expect(body(1).config.labels[0]).toMatchObject({
    key: 'kunder',
    when: [{ field: 'from', contains }],
  });
  expect(calls(fetch)).toEqual(['status', 'save']);
});

it('keeps the connected page behind the confirmation after Google consent', async () => {
  reply({
    ...live(),
    automatic: false,
    plan: { id: 'plan', count: 3, leaving: 1, future: true },
  });
  render(<SettingsMailSorting />);
  await shows('Label inbox messages now (3)');
  expect(screen.getByText('New brief')).toBeInTheDocument();
  expect(screen.getByRole('tablist', { hidden: true })).toBeInTheDocument();
});

it('reads the Google result once and clears it from the address', async () => {
  window.history.replaceState(
    null,
    '',
    '/settings/mail-sorting?sortera=connected',
  );
  const replace = jest.spyOn(window.history, 'replaceState');
  reply(live());
  render(<SettingsMailSorting />);
  await shows('Gmail connected. Nothing has changed yet.');
  await waitFor(() => expect(location.search).toBe(''));
  expect(replace).toHaveBeenCalledTimes(1);
});

it('sets a rule, starts incoming mail and checks it without opening the inbox', async () => {
  const user = userEvent.setup();
  const status = {
    available: true,
    account,
    automatic: false,
    canLabel: true,
    connectionId: 'fixture',
  };
  const { fetch, body } = reply(status);
  render(<SettingsMailSorting />);
  await user.click(await screen.findByRole('tab', { name: /Labels/ }));
  await user.click(button(/^Customers/));
  await user.click(button('Add rule'));
  await user.type(screen.getByLabelText('Contains'), '@juniper.test');
  expect(calls(fetch)).toEqual(['status']);
  fetch.mockImplementationOnce(async (_url, init) =>
    response({ ...status, config: JSON.parse(init.body).config }),
  );
  await user.click(button('Save'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await user.click(tab(/Activity/));
  await user.click(button('Turn on sorting'));
  expect(screen.queryByText(/Label inbox messages now/)).toBeNull();
  fetch.mockResolvedValueOnce(
    response({ ...status, automatic: true, config: body(1).config }),
  );
  await user.click(button('Turn on'));
  await shows(/even with Scope closed/);
  expect(body(2)).toMatchObject({
    account,
    connectionId: 'fixture',
    config: body(1).config,
  });
  expect(body(2).config.labels[0].when).toEqual([
    { field: 'from', contains: '@juniper.test' },
  ]);
  fetch.mockResolvedValueOnce(
    response({ ...status, automatic: true, checkedAt: Date.now() }),
  );
  await user.click(button('Check now'));
  await shows(/Checked/);
  expect(calls(fetch)).toEqual(['status', 'save', 'incoming', 'checkNow']);
});

it('keeps edits made in a paused preview when starting from Activity', async () => {
  const { fetch } = await complete();
  const user = userEvent.setup();
  const review = getExampleReview();
  const saved = {
    ...state('seller', false, 'updated'),
    config: {
      labels: review.labels.map((label) =>
        label.key === 'kunder' ? { ...label, name: 'Clients' } : label,
      ),
    },
  };
  fetch
    .mockResolvedValueOnce(response(review))
    .mockResolvedValueOnce(response(saved))
    .mockResolvedValueOnce(response({ ...saved, automatic: true }));
  await user.click(button('Edit Customers'));
  const name = screen.getByLabelText('Label name');
  await user.clear(name);
  await user.type(name, 'Clients');
  await user.click(button('Save'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await user.click(tab(/Activity/));
  await user.click(button('Turn on sorting'));
  await user.click(button('Turn on'));
  await shows(/even with Scope closed/);
  expect(calls(fetch)).toEqual([
    'status',
    'preview',
    'decide',
    'save',
    'incoming',
  ]);
  const sent = JSON.parse(fetch.mock.calls[4][1].body);
  expect(sent.revision).toBe('updated');
  expect(sent.config.labels[0].name).toBe('Clients');
  expect(JSON.parse(fetch.mock.calls[3][1].body).config.labels[0].name).toBe(
    'Clients',
  );
});

it('stays on Activity when setup is refused after switching accounts', async () => {
  const user = userEvent.setup();
  const { fetch } = reply(state('first'));
  render(<SettingsMailSorting />);
  await user.click(
    await screen.findByRole('button', { name: 'Turn on sorting' }),
  );
  let finish!: () => void;
  const delayed = new Promise((resolve) => {
    finish = () => resolve(statusResponse('second'));
  });
  fetch
    .mockResolvedValueOnce({ ok: false, status: 409 })
    .mockReturnValueOnce(delayed);
  await user.click(button('Turn on'));
  await waitFor(() =>
    expect(calls(fetch)).toEqual(['status', 'incoming', 'status']),
  );
  expect(screen.queryByRole('button', { name: 'Refresh' })).toBeNull();
  finish();
  await shows(/Could not complete the request/);
  expect(button('second')).toBeVisible();
  expect(tab(/Activity/)).toHaveAttribute('aria-selected', 'true');
  expect(calls(fetch)).toEqual(['status', 'incoming', 'status']);
});

it('disables Turn on sorting when reverting a cancelled preview edit fails and shows the Clef disclosure', async () => {
  const user = userEvent.setup();
  const { fetch } = await complete();
  const review = { ...getExampleReview(), previewId: 'full' };
  expect(screen.getByText(/Cloudflare’s Clef/)).toBeVisible();
  fetch
    .mockResolvedValueOnce(response(review))
    .mockResolvedValueOnce({ ok: false, status: 503 });
  await user.click(button('Edit Newsletters'));
  await user.click(screen.getByRole('radio', { name: 'Keep in inbox' }));
  await waitFor(() => expect(calls(fetch)).toContain('decide'));
  await user.click(button('Cancel'));
  await shows(/Could not update the preview/);
  expect(button('Turn on sorting')).toBeDisabled();
});

it('drops in-memory preview across a failed status refresh and account switch, and resets decisions on refresh', async () => {
  const user = userEvent.setup();
  const { fetch } = await complete();
  const review = getExampleReview();
  // Blocker 2: edit & save in preview, then Refresh with a new preview; fresh mail replaces updated state.
  fetch
    .mockResolvedValueOnce(response(review))
    .mockResolvedValueOnce(response(review))
    .mockResolvedValueOnce(response({ ...state('seller'), revision: 'r2' }));
  await user.click(button('Edit Newsletters'));
  await user.click(screen.getByRole('radio', { name: 'Keep in inbox' }));
  await waitFor(() => expect(calls(fetch)).toContain('decide'));
  await user.click(button('Save'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const nextRead = stream();
  fetch
    .mockResolvedValueOnce(
      response({
        ...state('seller', false, 'r2'),
        history: { entries: [entry], more: false },
      }),
    )
    .mockResolvedValueOnce(nextRead.response);
  await user.click(button('Refresh'));
  await waitFor(() => expect(calls(fetch).at(-1)).toBe('preview'));
  nextRead.start();
  nextRead.rows(0, 1);
  nextRead.finish();
  await shows('Read just now');
  expect(JSON.parse(sessionStorage.getItem(cached)!).mails).toHaveLength(1);

  // Blocker 1: Activity -> failed status (null) -> Try again returns account B -> cache purged & Preview reads fresh.
  await user.click(tab(/Activity/));
  fetch.mockResolvedValueOnce({ ok: false, status: 503 });
  await user.click(
    await screen.findByRole('button', { name: 'Refresh history' }),
  );
  await shows('Could not load sorting settings.');
  const second = stream();
  fetch
    .mockResolvedValueOnce(statusResponse('other'))
    .mockResolvedValueOnce(second.response);
  await user.click(button('Try again'));
  await user.click(
    await screen.findByRole('button', { name: 'Preview inbox' }),
  );
  expect(sessionStorage.getItem(cached)).toBeNull();
  expect(calls(fetch).at(-1)).toBe('preview');
  second.start();
  second.finish();
  await shows('Read just now');
});

it('clamps skipInbox when a rule is deleted while a non-bulk label is unnamed', async () => {
  const user = userEvent.setup();
  const initial = getExampleReview();
  initial.labels[0] = {
    ...initial.labels[0],
    when: [{ field: 'from', contains: '@acme.test' }],
    action: 'skipInbox',
    canSkipInbox: true,
  };
  const { fetch } = reply({
    ...initial,
    labels: initial.labels.map((label, i) =>
      i === 0 ? { ...label, canSkipInbox: false } : label,
    ),
  });
  const Inbox = () => (
    <MailSortingPreview
      review={{
        ...initial,
        config: { labels: initial.labels },
        previewId: 'fixture',
      }}
      controls={useMailSorting({
        ...state('seller', false, 'r1'),
        config: { labels: initial.labels },
      })}
    />
  );
  render(<Inbox />);
  await user.click(button('Edit Customers'));
  const nameInput = screen.getByLabelText('Label name');
  await user.clear(nameInput);
  await user.click(button('Remove rule'));
  await user.type(nameInput, 'Customers');
  await waitFor(() => expect(calls(fetch)).toContain('decide'));
  fetch
    .mockResolvedValueOnce(
      response({
        ...initial,
        labels: initial.labels.map((label, i) =>
          i === 0 ? { ...label, canSkipInbox: false } : label,
        ),
      }),
    )
    .mockResolvedValueOnce(response(state('seller', false, 'r2')));
  await user.click(button('Save'));
  await waitFor(() => expect(calls(fetch)).toContain('save'));
  const saveCall = fetch.mock.calls.find(
    (call) => JSON.parse(call[1].body).action === 'save',
  );
  expect(JSON.parse(saveCall![1].body).config.labels[0].action).toBe('label');
});

it('does not fetch /personal when a delayed decide 409 settles after returning to Activity', async () => {
  const user = userEvent.setup();
  const read = stream();
  const fetch = jest
    .fn()
    .mockResolvedValueOnce(response(state('seller', false, 'r1')))
    .mockResolvedValueOnce(read.response);
  Object.assign(globalThis, { fetch });
  render(<SettingsMailSorting />);
  await user.click(
    await screen.findByRole('button', { name: 'Preview inbox' }),
  );
  read.start();
  read.rows(0, 15);
  read.finish();
  await shows('Read just now');
  await user.click(tab(/Labels/));
  await user.click(button(/^Customers/));
  await user.click(button('Add rule'));
  await user.type(screen.getByLabelText('Contains'), '@acme.test');
  fetch.mockImplementationOnce(async (_url, init) =>
    response({
      ...state('seller', false, 'r2'),
      config: JSON.parse(init.body).config,
    }),
  );
  await user.click(button('Save'));
  await shows('Saved “Customers”');
  let rejectDecide!: () => void;
  fetch.mockReturnValueOnce(
    new Promise((resolve) => {
      rejectDecide = () => resolve({ ok: false, status: 409 });
    }),
  );
  await user.click(tab(/Preview/));
  await waitFor(() => expect(calls(fetch).at(-1)).toBe('decide'));
  await user.click(tab(/Activity/));
  rejectDecide();
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(calls(fetch)).toEqual(['status', 'preview', 'save', 'decide']);
});

it('reports cooldown, retrying, interrupted, and left-as-is honestly and skips duplicate rules', async () => {
  const user = userEvent.setup();
  const item = {
    id: '9',
    at: new Date().toISOString(),
    sender: 'Sam <sam@aol.com>',
    subject: '',
    labels: ['Customers'],
    labelKeys: ['kunder'],
    archived: false,
    source: 'incoming' as const,
    pending: false,
    undone: null as boolean | null,
    undoable: true,
  };
  const checkedAt = 1_700_000_000_000;
  const base = {
    ...live([item]),
    checkedAt,
    config: { labels: getExampleReview().labels.slice(0, 8) },
  };
  base.config.labels[0] = {
    ...base.config.labels[0],
    when: [{ field: 'from', contains: 'sam@aol.com' }],
  };
  const { fetch } = reply(base);
  render(<SettingsMailSorting />);
  await shows('Sam');

  fetch.mockResolvedValueOnce(response(base));
  await user.click(button('Check now'));
  await shows('Already checked just now.');

  fetch.mockResolvedValueOnce(response({ ...base, retrying: true }));
  await user.click(button('Check now'));
  expect(
    (await screen.findAllByText(/retrying automatically/)).length,
  ).toBeGreaterThanOrEqual(1);

  fetch.mockResolvedValueOnce(
    response({ ...base, automatic: false, interrupted: true }),
  );
  await user.click(button('Check now'));
  await shows('Stopped after a problem');
  expect(screen.queryByText('No new mail since the last check.')).toBeNull();

  fetch.mockResolvedValueOnce(
    response({
      ...base,
      automatic: false,
      interrupted: true,
      history: {
        entries: [{ ...item, undone: false, undoable: false }],
        more: false,
      },
    }),
  );
  await user.click(button(/Sam/));
  await user.click(button('Undo'));
  await waitFor(() =>
    expect(
      screen.getAllByText(/left this message as it was in Gmail/).length,
    ).toBeGreaterThan(0),
  );
  expect(screen.queryByText('Undone. Sorting keeps running.')).toBeNull();

  await user.click(button('Always label sender…'));
  await user.click(await screen.findByRole('button', { name: 'Customers' }));
  await shows('Already set: mail from sam@aol.com gets Customers.');
  expect(calls(fetch)).not.toContain('save');
});

it('hides stale preview while re-deciding after leaving a pending preview save, and disables label edits while busy', async () => {
  const user = userEvent.setup();
  const read = stream();
  const fetch = jest
    .fn()
    .mockResolvedValueOnce(response(state('seller', false, 'r1')))
    .mockResolvedValueOnce(read.response);
  Object.assign(globalThis, { fetch });
  render(<SettingsMailSorting />);
  await user.click(
    await screen.findByRole('button', { name: 'Preview inbox' }),
  );
  read.start();
  read.rows(0, 15);
  read.finish();
  await shows('Read just now');

  const review = getExampleReview();
  let finishSave!: () => void;
  fetch
    .mockResolvedValueOnce(response(review))
    .mockResolvedValueOnce(response(review))
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finishSave = () => resolve(response(state('seller', false, 'r2')));
      }),
    );
  await user.click(button('Edit Newsletters'));
  await user.click(screen.getByRole('radio', { name: 'Keep in inbox' }));
  await waitFor(() => expect(calls(fetch)).toContain('decide'));
  await user.click(button('Save'));
  await waitFor(() => expect(calls(fetch).at(-1)).toBe('save'));
  await user.click(tab(/Labels/));
  expect(button(/^Customers/)).toBeDisabled();
  expect(tab(/Preview/)).toHaveAttribute('aria-disabled', 'true');
  finishSave();
  await waitFor(() =>
    expect(tab(/Preview/)).toHaveAttribute('aria-disabled', 'false'),
  );

  let finishDecide!: () => void;
  fetch.mockReturnValueOnce(
    new Promise((resolve) => {
      finishDecide = () => resolve(response(review));
    }),
  );
  await user.click(tab(/Preview/));
  await waitFor(() => expect(calls(fetch).at(-1)).toBe('decide'));
  expect(screen.queryByText(/Plan for March/)).toBeNull();
  expect(button('Turn on sorting')).toBeDisabled();
  finishDecide();
  await shows('Read just now');
});

it.each(['new-mail', 'new-revision'] as const)(
  'marks Preview out of date instead of infinite loading when Check now returns %s',
  async (kind) => {
    const user = userEvent.setup();
    const { fetch } = await complete(true);
    fetch.mockResolvedValueOnce(
      response(
        kind === 'new-mail'
          ? {
              ...state('seller', true),
              history: { entries: [entry], more: false },
            }
          : {
              ...state('seller', true, 'r3'),
              history: { entries: [], more: false },
            },
      ),
    );
    await user.click(button('Check now'));
    await shows(/This preview is out of date/);
    expect(button('Refresh')).toBeEnabled();
    expect(sessionStorage.getItem(cached)).toBeNull();
  },
);

it('reports an older undo outside the returned page without claiming Undone, and parses quoted display names safely', async () => {
  const user = userEvent.setup();
  const spoofed = {
    ...entry,
    id: '41',
    sender: '"Team <alias@office.example>" <person@aol.com>',
    subject: 'Quoted',
  };
  const ambiguous = {
    ...entry,
    id: '42',
    sender: 'Team <a@office.example> <b@office.example>',
    subject: 'Ambiguous',
  };
  const base = { ...live([spoofed, ambiguous]), undoCount: 4 };
  const { fetch, body } = reply(base);
  render(<SettingsMailSorting />);
  await user.click(await screen.findByRole('button', { name: /Quoted/ }));
  fetch.mockResolvedValueOnce(response({ ...live([ambiguous]), undoCount: 3 }));
  await user.click(button('Undo'));
  await shows('Updated. Load earlier activity to check.');
  expect(screen.queryByText(/Undone\./)).toBeNull();

  await user.click(button(/Ambiguous/));
  expect(
    screen.queryByRole('button', { name: 'Always label sender…' }),
  ).toBeNull();

  // Re-open with spoofed visible to assert quoted alias is ignored in favour of person@aol.com.
  fetch.mockResolvedValueOnce(response(base));
  await user.click(button('Refresh history'));
  await user.click(await screen.findByRole('button', { name: /Quoted/ }));
  fetch.mockResolvedValueOnce(response(base));
  await user.click(button('Always label sender…'));
  await user.click(await screen.findByRole('button', { name: 'Customers' }));
  await shows('New mail from person@aol.com gets Customers');
  const save = fetch.mock.calls.findIndex(
    (call) => JSON.parse(call[1].body).action === 'save',
  );
  expect(body(save).config.labels[0].when).toEqual([
    { field: 'from', contains: 'person@aol.com' },
  ]);
});

it('blocks Preview while Refresh history runs and invalidates cached preview when revision changes', async () => {
  const user = userEvent.setup();
  const read = stream();
  const initial = { ...live([entry]), automatic: false };
  const fetch = jest
    .fn()
    .mockResolvedValueOnce(response(initial))
    .mockResolvedValueOnce(read.response);
  Object.assign(globalThis, { fetch });
  render(<SettingsMailSorting />);
  await shows('New brief');
  await user.click(tab(/Preview/));
  read.start();
  read.rows(0, 15);
  read.finish();
  await shows('Read just now');
  await user.click(tab(/Activity/));

  let finishRefresh!: () => void;
  fetch.mockReturnValueOnce(
    new Promise((resolve) => {
      finishRefresh = () => resolve(response({ ...initial, revision: 'r2' }));
    }),
  );
  await user.click(button('Refresh history'));
  expect(tab(/Preview/)).toHaveAttribute('aria-disabled', 'true');
  finishRefresh();
  await waitFor(() =>
    expect(tab(/Preview/)).toHaveAttribute('aria-disabled', 'false'),
  );
  expect(sessionStorage.getItem(cached)).toBeNull();
});

it('disables desktop label picker during a pending save and rejects comma-containing senders', async () => {
  const user = userEvent.setup();
  const commas = {
    ...entry,
    id: '43',
    sender: 'team,person@office.example',
    subject: 'Comma bare',
  };
  const angleComma = {
    ...entry,
    id: '44',
    sender: 'Team <a,b@office.example>',
    subject: 'Comma angle',
  };
  reply(live([commas, angleComma]));
  const { unmount } = render(<SettingsMailSorting />);
  await user.click(await screen.findByRole('button', { name: /Comma bare/ }));
  expect(
    screen.queryByRole('button', { name: 'Always label sender…' }),
  ).toBeNull();
  await user.click(button(/Comma angle/));
  expect(
    screen.queryByRole('button', { name: 'Always label sender…' }),
  ).toBeNull();
  unmount();

  const { fetch } = await complete();
  const review = getExampleReview();
  let finishSave!: () => void;
  fetch
    .mockResolvedValueOnce(response(review))
    .mockResolvedValueOnce(response(review))
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finishSave = () => resolve(response(state('seller', false, 'r2')));
      }),
    );
  await user.click(button('Edit Newsletters'));
  await user.click(screen.getByRole('radio', { name: 'Keep in inbox' }));
  await waitFor(() => expect(calls(fetch)).toContain('decide'));
  await user.click(button('Save'));
  await waitFor(() => expect(calls(fetch).at(-1)).toBe('save'));
  expect(
    button(/^Change label for .*The week in infrastructure/),
  ).toBeDisabled();
  expect(button('New label')).toBeDisabled();
  finishSave();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('blocks openPreview and aborts same-batch preview requests when refreshHistory updates revision', async () => {
  const initial = {
    ...state(account, false, 'r1'),
    connectionId: 'fixture',
    history: { entries: [], more: false },
  };
  const review = getExampleReview();
  sessionStorage.setItem(
    cached,
    JSON.stringify({
      ...review,
      previewId: 'full',
      account: initial.account,
      connectionId: initial.connectionId,
      revision: 'r1',
      automatic: false,
      total: review.mails.length,
      unread: 0,
      readAt: Date.now(),
    }),
  );
  let controls!: ReturnType<typeof useMailSorting>;
  const HarnessEffect = () => {
    controls = useMailSorting(initial);
    return null;
  };
  let finishRefresh!: () => void;
  const fetch = jest.fn().mockReturnValueOnce(
    new Promise((resolve) => {
      finishRefresh = () => resolve(response({ ...initial, revision: 'r2' }));
    }),
  );
  Object.assign(globalThis, { fetch });
  const first = render(<HarnessEffect />);
  act(() => {
    void controls.refreshHistory();
    void controls.openPreview();
  });
  expect(controls.tab).toBe('activity');
  await act(async () => {
    finishRefresh();
  });
  expect(controls.status?.revision).toBe('r2');
  expect(sessionStorage.getItem(cached)).toBeNull();
  expect(calls(fetch)).toEqual(['status']);
  first.unmount();

  const read = stream();
  let finishSecond!: () => void;
  const signals: AbortSignal[] = [];
  const fetch2 = jest.fn((_url: string, init: RequestInit) => {
    if (init.signal) signals.push(init.signal);
    const body = JSON.parse(String(init.body));
    if (body.action === 'status')
      return new Promise((resolve) => {
        finishSecond = () => resolve(response({ ...initial, revision: 'r2' }));
      });
    return Promise.resolve(read.response);
  });
  Object.assign(globalThis, { fetch: fetch2 });
  render(<HarnessEffect />);
  act(() => {
    void controls.openPreview();
    void controls.refreshHistory();
  });
  await act(async () => {
    finishSecond();
  });
  expect(signals[0]?.aborted).toBe(true);
  expect(controls.preview).toBe('refresh');
  expect(sessionStorage.getItem(cached)).toBeNull();
});

it('shows Activity archive-hold reasons only for labels set to skip the inbox', async () => {
  const user = userEvent.setup();
  const kept = {
    ...entry,
    id: '91',
    subject: 'Keep in inbox alert',
    labels: ['Notifications'],
    labelKeys: ['aviseringar'],
    archived: false,
    held: 'unproven' as const,
    why: {
      who: 'service',
      what: 'notification',
      by: { aviseringar: 'kind' as const },
    },
  };
  const labels = getExampleReview().labels.map(({ key, name, on, action }) => ({
    key,
    name,
    on,
    action,
  }));
  reply({ ...live([kept]), config: { labels } });
  const { unmount } = render(<SettingsMailSorting />);
  await user.click(
    await screen.findByRole('button', { name: /Keep in inbox alert/ }),
  );
  expect(screen.getByText(/Stayed in the inbox\./)).toBeVisible();
  expect(
    screen.queryByText(/Not enough evidence to archive this safely\./),
  ).toBeNull();
  unmount();

  const skipping = labels.map((label) =>
    label.key === 'aviseringar'
      ? { ...label, action: 'skipInbox' as const }
      : label,
  );
  reply({ ...live([kept]), config: { labels: skipping } });
  render(<SettingsMailSorting />);
  await user.click(
    await screen.findByRole('button', { name: /Keep in inbox alert/ }),
  );
  expect(
    screen.getByText(/Not enough evidence to archive this safely\./),
  ).toBeVisible();
});

it.each([
  ['Google Search Console <sc-noreply@google.com>', 'sc-noreply@google.com'],
  [
    '"Daniel (Basecamp)" <notifications@app.basecamp.com>',
    'notifications@app.basecamp.com',
  ],
  [
    'anomalydetection@costalerts.amazonaws.com',
    'anomalydetection@costalerts.amazonaws.com',
  ],
])(
  'keeps exact address on shared platforms and previews rule for %s',
  async (sender, contains) => {
    const user = userEvent.setup();
    const { fetch, body } = reply(live([{ ...entry, sender }]));
    render(<SettingsMailSorting />);
    await user.click(await screen.findByRole('button', { name: /New brief/ }));
    fetch.mockImplementationOnce(async (_url, init) =>
      response({
        ...live([{ ...entry, sender }]),
        config: JSON.parse(init.body).config,
      }),
    );
    await user.click(button('Always label sender…'));
    expect(await screen.findByText(`From ${contains}`)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Notifications' }));
    await shows(`New mail from ${contains} gets Notifications`);
    expect(
      body(1).config.labels.find(
        (l: { key: string }) => l.key === 'aviseringar',
      ).when,
    ).toEqual([{ field: 'from', contains }]);
  },
);

it('separates outside-inbox mail from Inbox, deduplicates bare sender names, and hides mobile label picker on already-sorted mail', async () => {
  const user = userEvent.setup();
  const review = getExampleReview();
  const bare = {
    ...review.mails[0],
    id: 'bare-sorted',
    fromName: 'alerts@costalerts.amazonaws.com',
    fromAddress: 'alerts@costalerts.amazonaws.com',
    subject: 'Cost anomaly',
    inInbox: true,
    alreadySorted: true,
    labels: ['aviseringar'],
    outcome: 'labelled' as const,
  };
  const outsideUndecided = {
    ...review.mails[1],
    id: 'outside-undecided',
    fromName: 'cold@pitch.example',
    fromAddress: 'cold@pitch.example',
    subject: 'Archived pitch',
    inInbox: false,
    alreadySorted: false,
    labels: [],
    outcome: 'undecided' as const,
    held: 'outside' as const,
  };
  const custom = {
    ...review,
    previewId: 'custom',
    mails: [bare, outsideUndecided],
  };
  const liveStatus = { ...live(), automatic: true };
  const ndjson = () => {
    Object.assign(globalThis, { TextDecoderStream });
    const chunks = [
      { labels: custom.labels },
      { total: custom.mails.length },
      ...custom.mails.map((mail) => ({ mail })),
      { previewId: 'custom', unasked: [], unread: 0 },
    ]
      .map((item) => JSON.stringify(item) + '\n')
      .join('');
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(chunks));
        controller.close();
      },
    });
    return { ok: true, body };
  };
  const mockFetch = () =>
    Object.assign(globalThis, {
      fetch: jest
        .fn()
        .mockResolvedValueOnce(response(liveStatus))
        .mockResolvedValueOnce(ndjson()),
    });
  mockFetch();
  const { unmount } = render(<SettingsMailSorting />);
  await user.click(await screen.findByRole('tab', { name: /Preview/ }));
  await shows('Read just now');
  expect(button(/^Inbox 1$/)).toBeVisible();
  expect(button(/^No label 0$/)).toBeVisible();
  expect(button(/^Outside inbox 1$/)).toBeVisible();
  expect(screen.queryByText('Archived pitch')).toBeNull();
  await user.click(button(/Cost anomaly/));
  expect(screen.getAllByText('alerts@costalerts.amazonaws.com').length).toBe(2);
  await user.click(button(/^Outside inbox 1$/));
  await shows('Archived pitch');
  unmount();

  Object.defineProperty(window, 'innerWidth', {
    value: 390,
    configurable: true,
  });
  mockFetch();
  render(<SettingsMailSorting />);
  await user.click(await screen.findByRole('tab', { name: /Preview/ }));
  await shows('Read just now');
  await user.click(button(/Cost anomaly/));
  expect(screen.queryByText('Changes apply in Gmail immediately.')).toBeNull();
  Object.defineProperty(window, 'innerWidth', {
    value: 1024,
    configurable: true,
  });
});

it('keeps mobile live-correction offer visible, handles empty sender address, and resets Outside inbox after retry', async () => {
  const user = userEvent.setup();
  const review = getExampleReview();
  const editableMail = {
    ...review.mails[0],
    id: 'live-edit',
    fromName: 'Elias',
    fromAddress: 'elias@acuminor.com',
    subject: 'Live edit mail',
    inInbox: true,
    alreadySorted: false,
    labels: ['aviseringar'],
    outcome: 'labelled' as const,
  };
  const emptyAddressMail = {
    ...review.mails[1],
    id: 'empty-addr',
    fromName: 'Contact Only',
    fromAddress: '',
    subject: 'Missing address mail',
    inInbox: true,
    alreadySorted: true,
    labels: ['kunder'],
    outcome: 'labelled' as const,
  };
  const outsideMail = {
    ...review.mails[2],
    id: 'temp-outside',
    fromName: 'Temp',
    fromAddress: 'temp@example.com',
    subject: 'Temp archived mail',
    inInbox: false,
    alreadySorted: false,
    labels: [],
    outcome: 'undecided' as const,
    held: 'outside' as const,
  };
  const makeStream = (mails: typeof review.mails, closeEarly = false) => {
    Object.assign(globalThis, { TextDecoderStream });
    const items: object[] = [
      { labels: review.labels },
      { total: mails.length + (closeEarly ? 1 : 0) },
      ...mails.map((mail) => ({ mail })),
    ];
    if (!closeEarly)
      items.push({ previewId: 'live-p1', unasked: [], unread: 0 });
    const text = items.map((item) => JSON.stringify(item) + '\n').join('');
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(text));
        controller.close();
      },
    });
    return { ok: true, body };
  };
  const liveStatus = { ...live(), automatic: true };

  // Desktop: empty sender address does not duplicate name; partial retry resets vanished Outside inbox filter.
  const fetchDesktop = jest
    .fn()
    .mockResolvedValueOnce(response(liveStatus))
    .mockResolvedValueOnce(makeStream([emptyAddressMail, outsideMail], true))
    .mockResolvedValueOnce(response(liveStatus))
    .mockResolvedValueOnce(makeStream([emptyAddressMail], false));
  Object.assign(globalThis, { fetch: fetchDesktop });
  const { unmount } = render(<SettingsMailSorting />);
  await user.click(await screen.findByRole('tab', { name: /Preview/ }));
  await shows('Missing address mail');
  await user.click(button(/^Outside inbox 1$/));
  await shows('Temp archived mail');
  await user.click(button('Try again'));
  await shows('Missing address mail');
  await user.click(button(/Missing address mail/));
  expect(screen.getAllByText('Contact Only').length).toBe(2);
  unmount();
  sessionStorage.clear();

  // Mobile live correction keeps confirmation + "Always for mail from ..." visible after alreadySorted flips true.
  Object.defineProperty(window, 'innerWidth', {
    value: 390,
    configurable: true,
  });
  try {
    const fetchMobile = jest
      .fn()
      .mockResolvedValueOnce(response(liveStatus))
      .mockResolvedValueOnce(
        makeStream([editableMail, emptyAddressMail], false),
      )
      .mockResolvedValueOnce(response(liveStatus));
    Object.assign(globalThis, { fetch: fetchMobile });
    render(<SettingsMailSorting />);
    await user.click(await screen.findByRole('tab', { name: /Preview/ }));
    await shows('Live edit mail');
    await user.click(button(/Live edit mail/));
    await user.click(
      within(dialog()).getByRole('button', { name: 'Customers' }),
    );
    await shows('Applied Customers in Gmail. Kept in inbox.');
    expect(
      within(dialog()).getByRole('button', {
        name: 'Always for mail from acuminor.com',
      }),
    ).toBeVisible();
    expect(
      within(dialog()).queryByText('Changes apply in Gmail immediately.'),
    ).toBeNull();
    // Closing the corrected sheet and opening an unrelated mail does not show the first mail's offer.
    await user.keyboard('{Escape}');
    await user.click(button(/Missing address mail/));
    expect(
      within(dialog()).queryByText(
        'Applied Customers in Gmail. Kept in inbox.',
      ),
    ).toBeNull();
    expect(
      within(dialog()).queryByRole('button', {
        name: 'Always for mail from acuminor.com',
      }),
    ).toBeNull();
  } finally {
    Object.defineProperty(window, 'innerWidth', {
      value: 1024,
      configurable: true,
    });
  }
});

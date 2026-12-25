import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ActivityEntry, scope } from 'scope';

import { Entry } from '@/activities/timeline/Entry';
import { around, field, kind } from '@/records/__tests__/cell';

const deal = kind('deal', [
  field('name', { words: 'Name' }),
  field('stage', {
    words: 'Stage',
    type: 'choice',
    choices: [
      { is: 'meeting', words: 'Meeting' },
      { is: 'won', words: 'Won' },
    ],
  }),
]);
const note = kind('note', [field('body', { type: 'prose' })]);
const sealed = {
  ...kind('sealed', [field('made_at', { type: 'time' })]),
  single: 'Confidential note',
};

const mockOpen = jest.fn();
jest.mock(
  '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel',
  () => ({
    useOpenRoutedPageInSidePanel: () => ({
      openRoutedPageInSidePanel: mockOpen,
    }),
  }),
);

const show = (entry: Partial<ActivityEntry>) =>
  render(
    <Entry
      record="1"
      recordName="Två båtar"
      me="Sven Säljare"
      isLast
      entry={{
        at: '2026-12-01T10:00:00Z',
        did: 'changed',
        kind: 'deal',
        id: '1',
        name: 'Två båtar',
        sort: null,
        who: 'Sven Säljare',
        via: null,
        rule: null,
        calls: [],
        fields: [],
        ...entry,
      }}
    />,
    { wrapper: around([deal, note, sealed]).World },
  );

const text = () => document.body.textContent;

afterEach(() => jest.restoreAllMocks());

/** The server, on which these were changed in the same call. */
const changedWith = (...changes: { kind: string; id: string }[]) =>
  jest.spyOn(scope, 'act').mockResolvedValue({ changes } as never);
const deals = (...ids: string[]) => ids.map((one) => ({ kind: 'deal', id: one }));
const stage = {
  calls: ['later', 'first'],
  fields: [{ name: 'stage', was: 'meeting', now: 'won' }],
};
const UNDO = { call: 'later', also: ['first'] };

test('a change says who, what it was and what it became, and is taken back with one press', async () => {
  const act = changedWith(...deals('1', '1'));
  show({ via: 'Claude', ...stage });
  expect(text()).toMatch(/^Du \(Claude\)uppdaterad.*Möte→Vunnen/);
  await userEvent.click(screen.getByRole('button'));
  await waitFor(() => expect(act).toHaveBeenLastCalledWith('undo', UNDO));
});

test('what was done to many at once is taken back from all of them only when somebody has said yes to that', async () => {
  const act = changedWith(...deals('1', '2', '3'));
  show(stage);
  await userEvent.click(screen.getByRole('button'));
  expect(await screen.findByText('Ta tillbaka för 3 poster?')).toBeVisible();
  expect(act).not.toHaveBeenCalledWith('undo', UNDO);
  await userEvent.click(screen.getByRole('button', { name: 'Avbryt' }));
  expect(act).not.toHaveBeenCalledWith('undo', UNDO);

  await userEvent.click(screen.getByRole('button', { name: 'Ta tillbaka' }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Ta tillbaka' }));
  await waitFor(() => expect(act).toHaveBeenLastCalledWith('undo', UNDO));
});

test.each([
  ['a note with its links goes back at once', { kind: 'note', id: '2' }, [{ kind: 'note', id: '2' }, { kind: 'about', id: 'a' }, { kind: 'about', id: 'b' }], 0],
  ['a note that a merge brought along goes back with the merge, after a yes', { kind: 'note', id: '2' }, [{ kind: 'about', id: 'a' }, { kind: 'company', id: 'c' }], 1],
  ['a customer that many won deals made goes back with them, after a yes', { kind: 'deal', id: '1' }, [...deals('5', '6'), { kind: 'company', id: '1' }], 1],
])('%s', async (_, entry, changes, asks) => {
  changedWith(...changes);
  show({ did: 'linked', ...entry, calls: ['one'] });
  await userEvent.click(screen.getByRole('button', { name: 'Ta tillbaka' }));
  await waitFor(() => expect(scope.act).toHaveBeenCalledTimes(2 - asks));
  await waitFor(() => expect(screen.queryAllByRole('dialog')).toHaveLength(asks));
});

test('what was linked is named, and a field that is closed to the reader is not told of', () => {
  show({
    did: 'linked',
    kind: 'note',
    id: '2',
    name: 'Ringde Åsa',
    who: 'Tove',
  });
  expect(text()).toMatch(/^Tove.*Ringde Åsa/);
  cleanup();
  show({ did: 'linked', kind: 'message', id: '3', name: 'Båten', who: 'Kim' });
  expect(text()).toMatch(/^KimskrevBåten/);
  cleanup();
  show({
    did: 'clicked',
    kind: 'note',
    id: '2',
    name: 'Offerten',
    who: 'Kim',
    fields: ['https://www.boats.test/offer?a=1', 'https://boats.test/b'].map(
      (now) => ({ name: 'link', was: null, now }),
    ),
  });
  expect(text()).toMatch(/^Kimklickade iOfferten.*boats\.test\/offeroch 1 till$/);
  expect(screen.getByRole('link')).toHaveAttribute(
    'href',
    'https://www.boats.test/offer?a=1',
  );
  cleanup();
  show({
    did: 'linked',
    kind: 'note',
    id: '2',
    name: 'Offerten',
    who: 'Tove',
    opened: '2026-12-01T10:00:00Z',
  });
  expect(text()).toContain('kanske öppnat');
  cleanup();
  show({
    did: 'linked',
    kind: 'note',
    id: '2',
    name: 'Offerten',
    sort: 'email',
    went: 'unsure',
  });
  expect(text()).toMatch(/^Dusparade mejletOfferten.*Oklart om det gick iväg/);
  cleanup();
  show({ fields: [{ name: 'secret', was: null, now: 'x' }] });
  expect(text()).not.toContain('secret');
});

test('a confidential note says that it is one and not when it was written, and leads to where it is read', async () => {
  show({
    did: 'linked',
    kind: 'sealed',
    id: '2',
    name: '2026-12-25T04:53:11.120Z',
    who: 'Rut',
    calls: ['one'],
  });
  expect(text()).toMatch(/^Rutskrev enkonfidentiell anteckning/);
  expect(text()).not.toContain('04:53');
  // It is not taken back from here, so there is one button.
  await userEvent.click(screen.getByRole('button'));
  expect(mockOpen).toHaveBeenCalledWith(
    expect.objectContaining({ path: '/recruitment/notes/1' }),
  );
});

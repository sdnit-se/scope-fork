import { act, renderHook } from '@testing-library/react';
import { Provider } from 'jotai';
import { type PropsWithChildren } from 'react';
import { Refused, scope } from 'scope';

import { arrangedFromState } from '@/layout-customization/states/arrangedFromState';
import { useChangeMenu } from '@/navigation-menu-item/common/hooks/useChangeMenu';
import { navigationMenuItemsDraftState } from '@/navigation-menu-item/common/states/navigationMenuItemsDraftState';
import { navigationMenuItemsState } from '@/navigation-menu-item/common/states/navigationMenuItemsState';
import { useSaveNavigationMenuItemsDraft } from '@/navigation-menu-item/edit/hooks/useSaveNavigationMenuItemsDraft';
import { useTakeAway } from '@/navigation-menu-item/menu-choice/hooks/useTakeAway';
import { takenAwayState } from '@/navigation-menu-item/menu-choice/states/takenAwayState';
import { type Entry } from '@/start/arrangement';
import { ENTRY } from '@/start/questions';
import { fill } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { KNOWN } from '~/testing/known';

const entry = (id: string, more: Partial<Entry>): Entry => ({
  ...(Object.fromEntries(ENTRY.map((field) => [field, null])) as Omit<
    Entry,
    'id'
  >),
  id,
  place: 0,
  ...more,
});
const MENU = [
  entry('more', { sort: 'folder', name: 'More' }),
  entry('people', {
    sort: 'kind',
    kind: 'person',
    folder: { id: 'more', name: 'More' },
  }),
  entry('inbox', { sort: 'address', address: '/inbox', name: 'Inbox' }),
];

const shown = () =>
  jotaiStore.get(navigationMenuItemsState.atom).map(({ id }) => id);
const hook = <T,>(use: () => T) =>
  renderHook(use, {
    wrapper: ({ children }: PropsWithChildren) => (
      <Provider store={jotaiStore}>{children}</Provider>
    ),
  }).result.current;
const changes = () => jest.mocked(scope.change).mock.calls[0][0];

beforeEach(async () => {
  resetJotaiStore();
  jest.spyOn(scope, 'change').mockResolvedValue({} as never);
  await fill({ ...KNOWN, entries: MENU });
});
afterEach(() => jest.restoreAllMocks());

it('takes what is in a folder along with it', async () => {
  const changeMenu = hook(useChangeMenu);
  await act(() => changeMenu({ gone: ['more'] }));
  expect(changes()).toEqual([
    { kind: 'entry', id: 'more', trash: true },
    { kind: 'entry', id: 'people', trash: true },
  ]);
  expect(shown()).toEqual(['inbox']);
});

it('shows the menu as it was when it is refused', async () => {
  const no = new Refused({ code: 'forbidden', sentence: 'You may not.' });
  jest.mocked(scope.change).mockRejectedValue(no);
  const changeMenu = hook(useChangeMenu);
  await act(() => expect(changeMenu({ gone: ['inbox'] })).rejects.toBe(no));
  expect(shown()).toEqual(['more', 'people', 'inbox']);
});

it('saves only what is new, other than it was, or gone', async () => {
  const [more, people] = jotaiStore.get(navigationMenuItemsState.atom);
  jotaiStore.set(navigationMenuItemsDraftState.atom, [
    { ...more, name: 'Less' },
    people,
    { ...more, id: 'new', name: 'Another' },
  ]);
  const { saveDraft } = hook(useSaveNavigationMenuItemsDraft);
  await act(() => saveDraft());
  expect(changes()).toMatchObject([
    { id: 'new', make: true, set: { name: 'Another' } },
    { id: 'more', set: { name: 'Less' } },
    { id: 'inbox', trash: true },
  ]);
});

it('leaves what a colleague has added since somebody began, and says what they had before them', async () => {
  const items = jotaiStore.get(navigationMenuItemsState.atom);
  jotaiStore.set(arrangedFromState, { items, pages: [] });
  jotaiStore.set(navigationMenuItemsDraftState.atom, [
    { ...items[0], name: 'Less' },
    ...items.slice(1),
  ]);
  await fill({
    ...KNOWN,
    entries: [
      entry('more', { sort: 'folder', name: 'Even more' }),
      ...MENU.slice(1),
      entry('theirs', { sort: 'kind', kind: 'company' }),
    ],
  });
  const { saveDraft } = hook(useSaveNavigationMenuItemsDraft);
  await act(() => saveDraft());
  expect(changes()).toEqual([
    {
      kind: 'entry',
      id: 'more',
      set: { name: 'Less' },
      from: { name: 'More' },
    },
  ]);
});

it('makes all of a menu that nobody had arranged, under ids of its own', async () => {
  await fill(KNOWN);
  expect(shown()).toEqual(['all.company', 'all.person']);
  jotaiStore.set(
    navigationMenuItemsDraftState.atom,
    jotaiStore.get(navigationMenuItemsState.atom).slice(0, 1),
  );
  const { saveDraft } = hook(useSaveNavigationMenuItemsDraft);
  await act(() => saveDraft());
  expect(changes()).toMatchObject([{ make: true, set: { kind: 'company' } }]);
  expect(changes()[0].id).toMatch(/^[0-9a-f-]{36}$/);
});

it('remembers what somebody has taken away for themselves in one entry', async () => {
  const make = jest.spyOn(scope, 'make').mockResolvedValue({} as never);
  const takeAway = hook(useTakeAway);
  await act(() => takeAway(['more']));
  expect(make).toHaveBeenCalledWith(
    'entry',
    { member: 'sven', takes_away: ['more'] },
    expect.any(String),
  );
  await fill({
    ...KNOWN,
    entries: [...MENU, entry('mine', { sort: 'hides', takes_away: ['more'] })],
  });
  expect(jotaiStore.get(takenAwayState.atom)).toEqual({
    id: 'mine',
    ids: ['more'],
  });
  expect(shown()).not.toContain('mine');
});

it('does not show what leads to something closed or in the trash', async () => {
  await fill({
    ...KNOWN,
    entries: [...MENU, entry('closed', { sort: 'record', target: null })],
  });
  expect(shown()).not.toContain('closed');
});

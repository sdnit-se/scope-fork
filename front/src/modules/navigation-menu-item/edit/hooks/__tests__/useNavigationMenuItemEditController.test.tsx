import { act, renderHook, screen } from '@testing-library/react';
import { Refused, scope } from 'scope';
import { NavigationMenuItemType } from 'twenty-shared/types';

import { navigationMenuItemsDraftState } from '@/navigation-menu-item/common/states/navigationMenuItemsDraftState';
import { useNavigationMenuItemEditController } from '@/navigation-menu-item/edit/hooks/useNavigationMenuItemEditController';
import { fill } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { Around } from '~/testing/Around';
import { KNOWN } from '~/testing/known';

const folder = (name: string) => ({
  type: NavigationMenuItemType.FOLDER,
  name,
});
const draft = () => jotaiStore.get(navigationMenuItemsDraftState.atom);
const both = () =>
  renderHook(
    () => ({
      everybodys: useNavigationMenuItemEditController('workspace'),
      mine: useNavigationMenuItemEditController('favorite'),
    }),
    { wrapper: Around },
  ).result;

beforeEach(async () => {
  resetJotaiStore();
  await fill(KNOWN);
  jotaiStore.set(navigationMenuItemsDraftState.atom, []);
});
afterEach(() => jest.restoreAllMocks());

it("saves a favourite at once, and keeps what is everybody's until the menu is saved", async () => {
  const change = jest.spyOn(scope, 'change').mockResolvedValue({} as never);
  const result = both();
  let [mine, everybodys] = ['', ''];
  await act(async () => {
    mine = result.current.mine.createItem(folder('Mine'));
    everybodys = result.current.everybodys.createItem(folder('Ours'));
  });

  expect(change.mock.calls.map(([changes]) => changes)).toEqual([
    [
      expect.objectContaining({
        id: mine,
        make: true,
        set: expect.objectContaining({ name: 'Mine', member: 'sven' }),
      }),
    ],
  ]);
  expect(draft()).toMatchObject([{ id: everybodys, name: 'Ours' }]);

  await act(() =>
    result.current.everybodys.updateItem(everybodys, { name: 'All of us' }),
  );
  await act(() => result.current.mine.updateItem(mine, { name: 'Only me' }));
  expect(draft()?.[0].name).toBe('All of us');
  expect(change).toHaveBeenLastCalledWith([
    { kind: 'entry', id: mine, set: { name: 'Only me' } },
  ]);

  await act(() => result.current.everybodys.deleteItems([everybodys]));
  await act(() => result.current.mine.deleteItems([mine]));
  expect(draft()).toEqual([]);
  expect(change).toHaveBeenLastCalledWith([
    { kind: 'entry', id: mine, trash: true },
  ]);
  expect(change).toHaveBeenCalledTimes(3);
});

it('says so when a favourite could not be saved', async () => {
  jest
    .spyOn(scope, 'change')
    .mockRejectedValue(new Refused({ code: 'busy', sentence: '' }));
  const result = both();
  await act(async () => void result.current.mine.createItem(folder('Mine')));

  await screen.findByText('Det gick inte att lägga till i favoriter');
});

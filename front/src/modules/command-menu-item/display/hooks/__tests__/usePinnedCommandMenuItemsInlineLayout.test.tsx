import { act, renderHook } from '@testing-library/react';
import { IconBolt } from 'twenty-ui/icon';

import { usePinnedCommandMenuItemsInlineLayout } from '@/command-menu-item/display/hooks/usePinnedCommandMenuItemsInlineLayout';
import { resetJotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { type Button } from '~/areas/area';
import { Around } from '~/testing/Around';

const button = (name: string): Button => ({
  name,
  label: name,
  Icon: IconBolt,
  place: 'records',
  usePress: () => () => undefined,
});
const BUTTONS = ['one', 'two', 'three'].map(button);
const names = (all: Button[]) => all.map(({ name }) => name);

it('shows as many buttons as there is room for, and leaves the rest to the menu', () => {
  resetJotaiStore();
  const { result } = renderHook(
    () =>
      usePinnedCommandMenuItemsInlineLayout({
        buttons: BUTTONS,
        layoutKey: 'page-header',
      }),
    { wrapper: Around },
  );
  const room = (width: number) => act(() => result.current.onRoom({ width }));

  // Nothing jumps about while they are still being measured.
  room(1000);
  expect(result.current.fitting).toEqual([]);

  act(() =>
    names(BUTTONS).forEach((name) =>
      result.current.onWidth(name)({ width: 100 }),
    ),
  );
  expect(names(result.current.fitting)).toEqual(['one', 'two', 'three']);

  // Two of them and what stands between take 208.
  room(210);
  expect(names(result.current.fitting)).toEqual(['one', 'two']);
  expect(names(result.current.others)).toEqual(['three']);
});

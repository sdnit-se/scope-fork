import { useCallback } from 'react';

import { PINNED_COMMAND_MENU_ITEMS_GAP } from '@/command-menu-item/display/constants/PinnedCommandMenuItemsGap';
import { commandMenuPinnedInlineLayoutFamilyState } from '@/command-menu-item/display/states/commandMenuPinnedInlineLayoutFamilyState';
import { type PinnedCommandMenuItemsLayoutKey } from '@/command-menu-item/display/types/PinnedCommandMenuItemsLayoutKey';
import { getVisibleCommandMenuItemCountForContainerWidth } from '@/command-menu-item/display/utils/getVisibleCommandMenuItemCountForContainerWidth';
import { useAtomFamilyState } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyState';
import { type Button } from '~/areas/area';

type Size = { width: number };

/** Which of the buttons have room, and which do not. Until all are measured none has. */
export const usePinnedCommandMenuItemsInlineLayout = ({
  buttons,
  layoutKey,
  containerWidth,
}: {
  buttons: Button[];
  layoutKey: PinnedCommandMenuItemsLayoutKey;
  /** The room there is, when whoever stands around knows it already. */
  containerWidth?: number;
}) => {
  const [measured, setMeasured] = useAtomFamilyState(
    commandMenuPinnedInlineLayoutFamilyState,
    layoutKey,
  );
  const room = containerWidth ?? measured.containerWidth;
  const widths = measured.commandMenuItemWidthsByKey;
  const names = buttons.map(({ name }) => name);
  const count =
    room > 0 && names.every((name) => widths[name] !== undefined)
      ? getVisibleCommandMenuItemCountForContainerWidth({
          commandMenuItemKeysInDisplayOrder: names,
          commandMenuItemWidthsByKey: widths,
          commandMenuItemsContainerWidth: room,
          commandMenuItemsGapWidth: PINNED_COMMAND_MENU_ITEMS_GAP,
        })
      : 0;

  return {
    fitting: buttons.slice(0, count),
    others: buttons.slice(count),
    onRoom: useCallback(
      ({ width }: Size) =>
        setMeasured((was) =>
          was.containerWidth === width
            ? was
            : { ...was, containerWidth: width },
        ),
      [setMeasured],
    ),
    onWidth: useCallback(
      (name: string) =>
        ({ width }: Size) =>
          setMeasured((was) =>
            was.commandMenuItemWidthsByKey[name] === width
              ? was
              : {
                  ...was,
                  commandMenuItemWidthsByKey: {
                    ...was.commandMenuItemWidthsByKey,
                    [name]: width,
                  },
                },
          ),
      [setMeasured],
    ),
  };
};

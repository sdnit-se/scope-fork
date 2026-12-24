import { useStore } from 'jotai';
import { useCallback } from 'react';
import { type Change } from 'scope';
import { v4 } from 'uuid';

import { arrangedFromState } from '@/layout-customization/states/arrangedFromState';
import {
  useChangeMenu,
  written,
} from '@/navigation-menu-item/common/hooks/useChangeMenu';
import { navigationMenuItemsDraftState } from '@/navigation-menu-item/common/states/navigationMenuItemsDraftState';
import { navigationMenuItemsSelector } from '@/navigation-menu-item/common/states/navigationMenuItemsSelector';
import { filterWorkspaceNavigationMenuItems } from '@/navigation-menu-item/common/utils/filterWorkspaceNavigationMenuItems';
import { isStandIn } from '@/start/arrangement';
import { isDeeplyEqual } from '~/utils/isDeeplyEqual';

/**
 * Saves the shared menu as it was left, whole or not at all, with what else was arranged meanwhile. What a colleague has added since
 * somebody began stays, and what they have changed is not written over.
 */
export const useSaveNavigationMenuItemsDraft = () => {
  const store = useStore();
  const changeMenu = useChangeMenu();

  const saveDraft = useCallback(
    async (also: Change[] = []) => {
      const draft = store.get(navigationMenuItemsDraftState.atom);
      if (!draft) return;

      // Until a company has arranged a menu, what shows is in no database. Then all that is left of it is new.
      const kept = new Map(
        filterWorkspaceNavigationMenuItems(
          store.get(arrangedFromState)?.items ??
            store.get(navigationMenuItemsSelector.atom),
        )
          .filter(({ id }) => !isStandIn(id))
          .map((item) => [item.id, item]),
      );
      const left = new Set(draft.map(({ id }) => id));

      await changeMenu({
        make: draft
          .filter(({ id }) => !kept.has(id))
          .map((item) => (isStandIn(item.id) ? { ...item, id: v4() } : item)),
        set: draft.filter((item) => {
          const was = kept.get(item.id);

          return (
            was !== undefined && !isDeeplyEqual(written(was), written(item))
          );
        }),
        was: kept,
        gone: [...kept.keys()].filter((id) => !left.has(id)),
        also,
      });
    },
    [changeMenu, store],
  );

  return { saveDraft };
};

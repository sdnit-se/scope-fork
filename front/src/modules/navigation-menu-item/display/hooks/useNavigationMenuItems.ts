import { useMemo } from 'react';
import { NavigationMenuItemType } from 'twenty-shared/types';

import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { navigationMenuItemsDraftState } from '@/navigation-menu-item/common/states/navigationMenuItemsDraftState';
import { navigationMenuItemsState } from '@/navigation-menu-item/common/states/navigationMenuItemsState';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { type NavigationMenuItemSection } from '@/navigation-menu-item/common/types/NavigationMenuItemSection';
import { useShown } from '@/navigation-menu-item/display/shown';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

/** The lines of the menu, or of one's favourites. While somebody arranges the menu it is as they have it so far. */
export const useNavigationMenuItems = (section: NavigationMenuItemSection) => {
  const all = useAtomStateValue(navigationMenuItemsState);
  const draft = useAtomStateValue(navigationMenuItemsDraftState);
  const isArranging = useAtomStateValue(isLayoutCustomizationModeEnabledState);
  const shown = useShown();

  return useMemo(() => {
    const items =
      section === 'favorite'
        ? all.filter(({ userWorkspaceId }) => userWorkspaceId)
        : isArranging && draft
          ? draft
          : all.filter(({ userWorkspaceId }) => !userWorkspaceId);
    const seen = items
      .filter((item) => shown(item) !== undefined)
      .toSorted((a, b) => a.position - b.position);
    const folderChildrenById = new Map<string, NavigationMenuItem[]>();
    for (const item of seen)
      if (item.folderId)
        folderChildrenById.set(item.folderId, [
          ...(folderChildrenById.get(item.folderId) ?? []),
          item,
        ]);
    // An empty folder is of use to whoever can put something in it.
    const topLevelItems = seen.filter(
      ({ id, type, folderId }) =>
        !folderId &&
        (type !== NavigationMenuItemType.FOLDER ||
          section === 'favorite' ||
          isArranging ||
          folderChildrenById.has(id)),
    );

    return {
      /** All that there are, also those that cannot be shown. */
      items,
      topLevelItems,
      folderChildrenById,
      /** Each folder with what is in it after it. */
      inOrder: topLevelItems.flatMap((item) => [
        item,
        ...(folderChildrenById.get(item.id) ?? []),
      ]),
    };
  }, [all, draft, isArranging, section, shown]);
};

import { isDefined } from 'twenty-shared/utils';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

export const filterHiddenNavigationMenuItems = (
  items: NavigationMenuItem[],
  hiddenNavigationMenuItemIds: string[],
): NavigationMenuItem[] =>
  items.filter(
    (item) =>
      !hiddenNavigationMenuItemIds.includes(item.id) &&
      !(
        isDefined(item.folderId) &&
        hiddenNavigationMenuItemIds.includes(item.folderId)
      ),
  );

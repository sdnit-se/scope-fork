import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

import { isDefined } from 'twenty-shared/utils';

export const filterWorkspaceNavigationMenuItems = (
  items: NavigationMenuItem[],
): NavigationMenuItem[] =>
  items.filter((item) => !isDefined(item.userWorkspaceId));

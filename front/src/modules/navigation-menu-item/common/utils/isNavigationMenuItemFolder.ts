import { NavigationMenuItemType } from 'twenty-shared/types';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

export const isNavigationMenuItemFolder = (
  item: Pick<NavigationMenuItem, 'type'>,
) => item.type === NavigationMenuItemType.FOLDER;

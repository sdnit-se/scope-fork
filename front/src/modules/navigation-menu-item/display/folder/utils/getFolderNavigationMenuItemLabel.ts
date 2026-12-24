import { t } from '@lingui/core/macro';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

export const getFolderNavigationMenuItemLabel = (
  item: Pick<NavigationMenuItem, 'name'>,
): string => {
  return item.name ?? t`Folder`;
};

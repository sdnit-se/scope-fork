import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

export const getRecordNavigationMenuItemLabel = (
  item: Pick<NavigationMenuItem, 'targetRecordIdentifier'>,
): string => {
  return item.targetRecordIdentifier?.labelIdentifier ?? '';
};

import { t } from '@lingui/core/macro';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { word } from '~/areas/word';

export const getLinkNavigationMenuItemLabel = (
  item: Pick<NavigationMenuItem, 'name' | 'link'>,
): string => {
  const linkUrl = (item.link ?? '').trim();
  return (item.name ? word(item.name) : linkUrl) || t`Link`;
};

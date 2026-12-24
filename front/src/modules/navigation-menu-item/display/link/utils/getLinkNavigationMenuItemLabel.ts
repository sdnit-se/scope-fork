import { t } from '@lingui/core/macro';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

export const getLinkNavigationMenuItemLabel = (
  item: Pick<NavigationMenuItem, 'name' | 'link'>,
): string => {
  const linkUrl = (item.link ?? '').trim();
  return (item.name ?? linkUrl) || t`Link`;
};

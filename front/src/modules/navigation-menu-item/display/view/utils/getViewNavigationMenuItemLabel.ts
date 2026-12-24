import { type View } from '@/views/types/View';
import { isDefined } from 'twenty-shared/utils';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { word } from '~/areas/word';

export const getViewNavigationMenuItemLabel = (
  item: Pick<NavigationMenuItem, 'viewId'>,
  views: Pick<View, 'id' | 'name' | 'objectMetadataId' | 'key'>[],
): string => {
  const view = views.find((view) => view.id === item.viewId);
  if (!isDefined(view)) {
    return '';
  }
  return word(view.name);
};

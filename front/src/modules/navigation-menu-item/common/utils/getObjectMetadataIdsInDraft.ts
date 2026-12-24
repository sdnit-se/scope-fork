import { NavigationMenuItemType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

export const getObjectMetadataIdsInDraft = (
  draft: Pick<NavigationMenuItem, 'type' | 'targetObjectMetadataId'>[],
): Set<string> =>
  draft.reduce<Set<string>>((ids, item) => {
    if (item.type !== NavigationMenuItemType.OBJECT) {
      return ids;
    }

    if (isDefined(item.targetObjectMetadataId)) {
      ids.add(item.targetObjectMetadataId);
    }

    return ids;
  }, new Set<string>());

import {
  type CommandMenuContextApi,
  NavigationMenuItemType,
} from 'twenty-shared/types';
import { IconHeart, IconHeartOff } from 'twenty-ui/icon';
import { v4 } from 'uuid';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { useChangeMenu } from '@/navigation-menu-item/common/hooks/useChangeMenu';
import { getNextUserFavoritePosition } from '@/navigation-menu-item/common/utils/getNextUserFavoritePosition';
import { useNavigationMenuItemsData } from '@/navigation-menu-item/display/hooks/useNavigationMenuItemsData';
import { type Area } from '~/areas/area';

const useAdd = () => {
  const change = useChangeMenu();
  const { navigationMenuItems, currentUserWorkspaceId } =
    useNavigationMenuItemsData();

  return ({
    objectMetadataItem,
    selectedRecords,
  }: HeadlessCommandContextApi) => {
    const had = navigationMenuItems.map(({ targetRecordId }) => targetRecordId);
    const place = getNextUserFavoritePosition(navigationMenuItems);

    return change({
      make: selectedRecords
        .filter(({ id }) => !had.includes(id))
        .map(({ id }, at) => ({
          id: v4(),
          type: NavigationMenuItemType.RECORD,
          targetRecordId: id,
          targetObjectMetadataId: objectMetadataItem?.id,
          userWorkspaceId: currentUserWorkspaceId,
          position: place + at,
        })),
    });
  };
};

const useRemove = () => {
  const change = useChangeMenu();
  const { navigationMenuItems } = useNavigationMenuItemsData();

  return ({ selectedRecords }: HeadlessCommandContextApi) =>
    change({
      gone: navigationMenuItems
        .filter(({ targetRecordId }) =>
          selectedRecords.some(({ id }) => id === targetRecordId),
        )
        .map(({ id }) => id),
    });
};

/** How many of those that are selected somebody has among their favourites, or none where there is nothing to have there. */
const isHad = (all: boolean) => (here: CommandMenuContextApi) =>
  here.numberOfSelectedRecords > 0 &&
  !here.isSelectAll &&
  !here.hasAnySoftDeleteFilterOnView &&
  here.selectedRecords.every(({ deletedAt, trashed_at }) =>
    [deletedAt, trashed_at].every((at) => at === undefined || at === null),
  ) &&
  here.favoriteRecordIds.length >= here.numberOfSelectedRecords === all;

export default {
  buttons: [
    {
      name: 'menu.favourite',
      label: 'Add to Favorites',
      Icon: IconHeart,
      place: 'records',
      shown: true,
      usePress: useAdd,
      when: isHad(false),
    },
    {
      name: 'menu.no-favourite',
      label: 'Remove from Favorites',
      Icon: IconHeartOff,
      place: 'records',
      shown: true,
      usePress: useRemove,
      when: isHad(true),
    },
  ],
} satisfies Area;

import { isDefined } from 'twenty-shared/utils';
import { doNotTranslate } from 'twenty-shared/i18n';

import { HeadlessEngineCommandWrapperEffect } from '@/command-menu-item/engine-command/components/HeadlessEngineCommandWrapperEffect';
import { useHeadlessCommandContextApi } from '@/command-menu-item/engine-command/hooks/useHeadlessCommandContextApi';
import { useChangeMenu } from '@/navigation-menu-item/common/hooks/useChangeMenu';
import { useNavigationMenuItemsData } from '@/navigation-menu-item/display/hooks/useNavigationMenuItemsData';

export const RemoveFromFavoritesCommand = () => {
  const { selectedRecords, objectMetadataItem } =
    useHeadlessCommandContextApi();

  if (!isDefined(objectMetadataItem)) {
    throw new Error(
      doNotTranslate('Object metadata is required to remove from favorites'),
    );
  }

  const { navigationMenuItems, workspaceNavigationMenuItems } =
    useNavigationMenuItemsData();

  const changeMenu = useChangeMenu();

  const handleExecute = () => {
    const navigationMenuItemIdsToDelete = selectedRecords
      .map((record) =>
        [...navigationMenuItems, ...workspaceNavigationMenuItems].find(
          (item) =>
            item.targetRecordId === record.id &&
            item.targetObjectMetadataId === objectMetadataItem.id,
        ),
      )
      .filter(isDefined)
      .map(({ id }) => id);

    if (navigationMenuItemIdsToDelete.length === 0) {
      return;
    }

    return changeMenu({ gone: navigationMenuItemIdsToDelete });
  };

  return <HeadlessEngineCommandWrapperEffect execute={handleExecute} />;
};

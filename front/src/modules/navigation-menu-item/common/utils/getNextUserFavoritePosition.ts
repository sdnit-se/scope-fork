import { isDefined } from 'twenty-shared/utils';

import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

export const getNextUserFavoritePosition = (
  navigationMenuItems: Pick<
    NavigationMenuItem,
    'folderId' | 'userWorkspaceId' | 'position'
  >[],
): number =>
  Math.max(
    ...navigationMenuItems
      .filter(
        (item) => !isDefined(item.folderId) && isDefined(item.userWorkspaceId),
      )
      .map((item) => item.position),
    0,
  ) + 1;

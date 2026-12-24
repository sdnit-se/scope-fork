import { v4 } from 'uuid';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { useChangeMenu } from '@/navigation-menu-item/common/hooks/useChangeMenu';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { useNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useNavigationMenuItems';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

/** One's own favourites, and a way to have more of them. */
export const useFavourites = () => {
  const { items } = useNavigationMenuItems('favorite');
  const me = useAtomStateValue(currentWorkspaceMemberState);
  const change = useChangeMenu();

  const add = (
    news: Omit<NavigationMenuItem, 'id' | 'position' | 'userWorkspaceId'>[],
  ) => {
    const place = Math.max(0, ...items.map(({ position }) => position)) + 1;

    return change({
      make: news.map((item, at) => ({
        ...item,
        id: v4(),
        userWorkspaceId: me?.id,
        position: place + at,
      })),
    });
  };

  return { items, add };
};

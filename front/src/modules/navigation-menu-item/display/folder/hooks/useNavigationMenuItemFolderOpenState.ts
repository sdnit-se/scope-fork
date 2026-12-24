import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { NavigationMenuItemType } from 'twenty-shared/types';
import { useIsMobile } from 'twenty-ui/utilities';

import { currentNavigationMenuItemFolderIdState } from '@/navigation-menu-item/common/states/currentNavigationMenuItemFolderIdState';
import { lastClickedNavigationMenuItemIdState } from '@/navigation-menu-item/common/states/lastClickedNavigationMenuItemIdState';
import { openNavigationMenuItemFolderIdsState } from '@/navigation-menu-item/common/states/openNavigationMenuItemFolderIdsState';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { useIdentifyActiveNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useIdentifyActiveNavigationMenuItems';
import { useShown } from '@/navigation-menu-item/display/shown';
import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
import { useSetAtomState } from '@/ui/utilities/state/jotai/hooks/useSetAtomState';

type UseNavigationMenuItemFolderOpenStateParams = {
  folderId: string;
  folderChildrenNavigationMenuItems: NavigationMenuItem[];
};

export const useNavigationMenuItemFolderOpenState = ({
  folderId,
  folderChildrenNavigationMenuItems,
}: UseNavigationMenuItemFolderOpenStateParams) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const shown = useShown();

  const [openNavigationMenuItemFolderIds, setOpenNavigationMenuItemFolderIds] =
    useAtomState(openNavigationMenuItemFolderIdsState);
  const setCurrentNavigationMenuItemFolderId = useSetAtomState(
    currentNavigationMenuItemFolderIdState,
  );

  const { activeNavigationMenuItemIds } =
    useIdentifyActiveNavigationMenuItems();
  const setLastClickedNavigationMenuItemId = useSetAtomState(
    lastClickedNavigationMenuItemIdState,
  );

  const [isManuallyClosed, setIsManuallyClosed] = useState(false);

  const isExplicitlyOpen = openNavigationMenuItemFolderIds.includes(folderId);
  const activeChildIndex = folderChildrenNavigationMenuItems.findIndex((item) =>
    activeNavigationMenuItemIds.includes(item.id),
  );
  const hasActiveChild = activeChildIndex !== -1;
  const isOpen = isExplicitlyOpen || (hasActiveChild && !isManuallyClosed);

  const handleToggle = () => {
    if (isMobile) {
      setCurrentNavigationMenuItemFolderId((prev) =>
        prev === folderId ? null : folderId,
      );
    } else {
      setOpenNavigationMenuItemFolderIds((current) =>
        isOpen
          ? current.filter((id) => id !== folderId)
          : current.includes(folderId)
            ? current
            : [...current, folderId],
      );
      setIsManuallyClosed(isOpen);
    }

    if (!isOpen) {
      const first = folderChildrenNavigationMenuItems.find(
        (item) => item.type !== NavigationMenuItemType.LINK && shown(item)?.to,
      );
      if (first) {
        setLastClickedNavigationMenuItemId(first.id);
        navigate(shown(first)?.to ?? '');
      }
    }
  };

  return {
    isOpen,
    handleToggle,
    hasActiveChild,
    activeChildIndex,
  };
};

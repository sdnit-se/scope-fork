import { type ReactNode } from 'react';

import { useNavigateToNavigationMenuItemLink } from '@/navigation-menu-item/common/hooks/useNavigateToNavigationMenuItemLink';
import { lastClickedNavigationMenuItemIdState } from '@/navigation-menu-item/common/states/lastClickedNavigationMenuItemIdState';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { NavigationMenuItemIcon } from '@/navigation-menu-item/display/components/NavigationMenuItemIcon';
import { useIdentifyActiveNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useIdentifyActiveNavigationMenuItems';
import { useIsNavigationMenuItemEditHighlighted } from '@/navigation-menu-item/display/hooks/useIsNavigationMenuItemEditHighlighted';
import { useShown } from '@/navigation-menu-item/display/shown';
import { NavigationMenuItemEditable } from '@/navigation-menu-item/edit/components/NavigationMenuItemEditable';
import { NavigationDrawerSubItem } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerSubItem';
import { getNavigationSubItemLeftAdornment } from '@/ui/navigation/navigation-drawer/utils/getNavigationSubItemLeftAdornment';
import { useSetAtomState } from '@/ui/utilities/state/jotai/hooks/useSetAtomState';

type NavigationMenuItemFolderSubItemProps = {
  navigationMenuItem: NavigationMenuItem;
  index: number;
  arrayLength: number;
  selectedIndex: number;
  isDragging: boolean;
  rightOptions?: ReactNode;
  onClick?: () => void;
  onNavigationMenuItemClick?: (item: NavigationMenuItem) => void;
};

export const NavigationMenuItemFolderSubItem = ({
  navigationMenuItem,
  index,
  arrayLength,
  selectedIndex,
  isDragging,
  rightOptions,
  onClick,
  onNavigationMenuItemClick,
}: NavigationMenuItemFolderSubItemProps) => {
  const isEditHighlightedInNavigationMenu =
    useIsNavigationMenuItemEditHighlighted(navigationMenuItem);
  const shown = useShown()(navigationMenuItem);
  const { navigateToNavigationMenuItemLink } =
    useNavigateToNavigationMenuItemLink();
  const setLastClickedNavigationMenuItemId = useSetAtomState(
    lastClickedNavigationMenuItemIdState,
  );

  const { activeNavigationMenuItemIds } =
    useIdentifyActiveNavigationMenuItems();

  const isActive = activeNavigationMenuItemIds.includes(navigationMenuItem.id);

  if (!shown) return null;
  const isEditable = onNavigationMenuItemClick !== undefined;
  const handleClick =
    onClick ??
    (() => {
      if (isEditable) return onNavigationMenuItemClick(navigationMenuItem);
      setLastClickedNavigationMenuItemId(navigationMenuItem.id);
      navigateToNavigationMenuItemLink(shown.to);
    });

  return (
    <NavigationMenuItemEditable item={navigationMenuItem}>
      <NavigationDrawerSubItem
        label={shown.label}
        secondaryLabel={shown.kindWords}
        Icon={() => (
          <NavigationMenuItemIcon item={navigationMenuItem} shown={shown} />
        )}
        to={isDragging || isEditable ? undefined : shown.to}
        onClick={handleClick}
        active={isActive}
        isSelectedInEditMode={isEditHighlightedInNavigationMenu}
        subItemState={getNavigationSubItemLeftAdornment({
          index,
          arrayLength,
          selectedIndex,
        })}
        rightOptions={rightOptions}
        isDragging={isDragging}
        triggerEvent="CLICK"
      />
    </NavigationMenuItemEditable>
  );
};

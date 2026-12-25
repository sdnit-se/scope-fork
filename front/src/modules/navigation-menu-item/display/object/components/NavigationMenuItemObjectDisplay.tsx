import { useNavigate } from 'react-router-dom';

import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { lastClickedNavigationMenuItemIdState } from '@/navigation-menu-item/common/states/lastClickedNavigationMenuItemIdState';
import { NavigationMenuItemIcon } from '@/navigation-menu-item/display/components/NavigationMenuItemIcon';
import { useIdentifyActiveNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useIdentifyActiveNavigationMenuItems';
import { type NavigationMenuItemSectionContentProps } from '@/navigation-menu-item/display/sections/types/NavigationMenuItemSectionContentProps';
import { useShown } from '@/navigation-menu-item/display/shown';
import { NavigationDrawerItem } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerItem';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useSetAtomState } from '@/ui/utilities/state/jotai/hooks/useSetAtomState';

/** A line that leads to a list, a view of one or a record. */
export const NavigationMenuItemObjectDisplay = ({
  item,
  editModeProps,
  isDragging,
  rightOptions,
}: NavigationMenuItemSectionContentProps) => {
  const isArranging = useAtomStateValue(isLayoutCustomizationModeEnabledState);
  const shown = useShown()(item);
  const navigate = useNavigate();
  const { activeNavigationMenuItemIds } =
    useIdentifyActiveNavigationMenuItems();
  const setLastClicked = useSetAtomState(lastClickedNavigationMenuItemIdState);

  if (!shown) return null;
  const go = () => {
    if (isDragging) return;
    setLastClicked(item.id);
    navigate(shown.to);
  };

  return (
    <NavigationDrawerItem
      label={shown.label}
      secondaryLabel={shown.kindWords}
      to={isArranging || isDragging ? undefined : shown.to}
      onClick={isArranging ? editModeProps?.onEditModeClick : go}
      Icon={() => <NavigationMenuItemIcon item={item} shown={shown} />}
      active={activeNavigationMenuItemIds.includes(item.id)}
      isSelectedInEditMode={editModeProps?.isSelectedInEditMode}
      isDragging={isDragging}
      triggerEvent={isArranging ? 'CLICK' : undefined}
      rightOptions={rightOptions}
    />
  );
};

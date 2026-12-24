import { selectedNavigationMenuItemIdInEditModeState } from '@/navigation-menu-item/common/states/selectedNavigationMenuItemIdInEditModeState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
export const useIsNavigationMenuItemEditHighlighted = (
  item: Pick<NavigationMenuItem, 'id' | 'folderId'>,
): boolean =>
  useAtomStateValue(selectedNavigationMenuItemIdInEditModeState) === item.id;

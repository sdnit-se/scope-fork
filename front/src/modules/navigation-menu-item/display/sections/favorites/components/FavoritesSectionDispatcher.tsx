import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { NavigationSections } from '@/navigation-menu-item/common/constants/NavigationSections';
import { NavigationMenuItemDndKitProvider } from '@/navigation-menu-item/display/dnd/providers/NavigationMenuItemDndKitProvider';
import { useNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useNavigationMenuItems';
import { FavoritesSection } from '@/navigation-menu-item/display/sections/favorites/components/FavoritesSection';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

export const FavoritesSectionDispatcher = () => {
  const isLayoutCustomizationModeEnabled = useAtomStateValue(
    isLayoutCustomizationModeEnabledState,
  );
  const { topLevelItems } = useNavigationMenuItems('favorite');

  if (topLevelItems.length === 0 || isLayoutCustomizationModeEnabled) {
    return null;
  }

  return (
    <NavigationMenuItemDndKitProvider section={NavigationSections.FAVORITES}>
      <FavoritesSection />
    </NavigationMenuItemDndKitProvider>
  );
};

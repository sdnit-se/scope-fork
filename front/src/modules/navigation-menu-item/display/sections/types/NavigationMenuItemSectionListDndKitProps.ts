import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { type EditModeProps } from '@/navigation-menu-item/display/sections/types/NavigationMenuItemSectionContentProps';

export type NavigationMenuItemSectionListDndKitProps = {
  filteredItems: NavigationMenuItem[];
  getEditModeProps: (item: NavigationMenuItem) => EditModeProps;
  folderChildrenById: Map<string, NavigationMenuItem[]>;
  onNavigationMenuItemClick?: (item: NavigationMenuItem) => void;
};

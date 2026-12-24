import { type ReactNode } from 'react';

import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

/** What a line does while the menu is arranged. */
export type EditModeProps = {
  isSelectedInEditMode: boolean;
  onEditModeClick?: () => void;
};

export type NavigationMenuItemSectionContentProps = {
  item: NavigationMenuItem;
  isEditInPlace?: boolean;
  editModeProps?: EditModeProps;
  isDragging: boolean;
  folderChildrenById: Map<string, NavigationMenuItem[]>;
  folderCount: number;
  rightOptions?: ReactNode;
  onNavigationMenuItemClick?: (item: NavigationMenuItem) => void;
  readOnly?: boolean;
  orphanIndex?: number;
};

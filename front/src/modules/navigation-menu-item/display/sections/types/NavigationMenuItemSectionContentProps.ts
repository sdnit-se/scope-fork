import type { ReactNode } from 'react';

import type { NavigationMenuItemClickParams } from '@/navigation-menu-item/display/hooks/useNavigationMenuItemSectionItems';
import type { EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

import type { EditModeProps } from '@/object-metadata/components/EditModeProps';

export type NavigationMenuItemSectionContentProps = {
  item: NavigationMenuItem;
  isEditInPlace?: boolean;
  editModeProps?: EditModeProps;
  isDragging: boolean;
  folderChildrenById: Map<string, NavigationMenuItem[]>;
  folderCount: number;
  rightOptions?: ReactNode;
  onNavigationMenuItemClick?: (params: NavigationMenuItemClickParams) => void;
  onActiveObjectMetadataItemClick?: (
    objectMetadataItem: EnrichedObjectMetadataItem,
    navigationMenuItemId: string,
  ) => void;
  readOnly?: boolean;
  orphanIndex?: number;
};

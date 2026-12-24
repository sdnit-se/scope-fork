import { NavigationMenuItemType } from 'twenty-shared/types';

import { NavigationMenuItemFolder } from '@/navigation-menu-item/display/folder/components/NavigationMenuItemFolder';
import { NavigationMenuItemLinkDisplay } from '@/navigation-menu-item/display/link/components/NavigationMenuItemLinkDisplay';
import { NavigationMenuItemObjectDisplay } from '@/navigation-menu-item/display/object/components/NavigationMenuItemObjectDisplay';
import type { NavigationMenuItemSectionContentProps } from '@/navigation-menu-item/display/sections/types/NavigationMenuItemSectionContentProps';
import { NavigationMenuItemEditable } from '@/navigation-menu-item/edit/components/NavigationMenuItemEditable';

type NavigationMenuItemDisplayProps = NavigationMenuItemSectionContentProps;

export const NavigationMenuItemDisplay = ({
  item,
  isEditInPlace,
  editModeProps,
  isDragging,
  folderChildrenById,
  folderCount,
  rightOptions,
  onNavigationMenuItemClick,
  readOnly,
  orphanIndex,
}: NavigationMenuItemDisplayProps) => {
  switch (item.type) {
    case NavigationMenuItemType.FOLDER:
      return (
        <NavigationMenuItemFolder
          item={item}
          isEditInPlace={isEditInPlace}
          editModeProps={editModeProps}
          isDragging={isDragging}
          folderChildrenById={folderChildrenById}
          folderCount={folderCount}
          onNavigationMenuItemClick={onNavigationMenuItemClick}
          readOnly={readOnly}
          orphanIndex={orphanIndex}
        />
      );
    case NavigationMenuItemType.LINK:
      return (
        <NavigationMenuItemEditable item={item}>
          <NavigationMenuItemLinkDisplay
            item={item}
            isEditInPlace={isEditInPlace}
            editModeProps={editModeProps}
            isDragging={isDragging}
            folderChildrenById={folderChildrenById}
            folderCount={folderCount}
            rightOptions={rightOptions}
            onNavigationMenuItemClick={onNavigationMenuItemClick}
            readOnly={readOnly}
          />
        </NavigationMenuItemEditable>
      );
    default:
      return (
        <NavigationMenuItemEditable item={item}>
          <NavigationMenuItemObjectDisplay
            item={item}
            isEditInPlace={isEditInPlace}
            editModeProps={editModeProps}
            isDragging={isDragging}
            folderChildrenById={folderChildrenById}
            folderCount={folderCount}
            rightOptions={rightOptions}
            onNavigationMenuItemClick={onNavigationMenuItemClick}
            readOnly={readOnly}
          />
        </NavigationMenuItemEditable>
      );
  }
};

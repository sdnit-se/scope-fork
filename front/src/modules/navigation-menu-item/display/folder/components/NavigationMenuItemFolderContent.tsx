import { t } from '@lingui/core/macro';
import { LightIconButton } from 'twenty-ui/components/input';
import { IconHeartOff } from 'twenty-ui/icon';

import { NavigationMenuItemDroppableIds } from '@/navigation-menu-item/common/constants/NavigationMenuItemDroppableIds';
import { useChangeMenu } from '@/navigation-menu-item/common/hooks/useChangeMenu';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { NavigationMenuItemIcon } from '@/navigation-menu-item/display/components/NavigationMenuItemIcon';
import { NavigationMenuItemSortableItem } from '@/navigation-menu-item/display/dnd/components/NavigationMenuItemSortableItem';
import { useShown } from '@/navigation-menu-item/display/shown';
import { NavigationMenuItemBackButton } from '@/navigation-menu-item/edit/components/NavigationMenuItemBackButton';
import { NavigationDrawerItem } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerItem';

type NavigationMenuItemFolderContentProps = {
  folderId: string;
  folderName: string;
  navigationMenuItems: NavigationMenuItem[];
  /** Whether it is their own. What stands in a folder of everybody's menu is nobody's to take away with one press. */
  isOwn: boolean;
};

export const NavigationMenuItemFolderContent = ({
  folderName,
  folderId,
  navigationMenuItems,
  isOwn,
}: NavigationMenuItemFolderContentProps) => {
  const shown = useShown();
  const changeMenu = useChangeMenu();

  const folderDroppableId = `${NavigationMenuItemDroppableIds.FAVORITE_FOLDER_PREFIX}${folderId}`;

  return (
    <>
      <NavigationMenuItemBackButton folderName={folderName} />
      {navigationMenuItems.map((navigationMenuItem, index) => {
        const line = shown(navigationMenuItem);
        if (!line) return null;

        return (
          <NavigationMenuItemSortableItem
            key={navigationMenuItem.id}
            id={navigationMenuItem.id}
            index={index}
            group={folderDroppableId}
          >
            <NavigationDrawerItem
              label={line.label}
              secondaryLabel={line.kindWords}
              Icon={() => (
                <NavigationMenuItemIcon
                  item={navigationMenuItem}
                  shown={line}
                />
              )}
              rightOptions={
                isOwn && (
                  <LightIconButton
                    onClick={(e) => {
                      e.stopPropagation();
                      void changeMenu({ gone: [navigationMenuItem.id] });
                    }}
                    emphasis="subtle"
                    aria-label={t`Remove from favorites`}
                  >
                    <IconHeartOff />
                  </LightIconButton>
                )
              }
              triggerEvent="CLICK"
              to={line.to}
            />
          </NavigationMenuItemSortableItem>
        );
      })}
    </>
  );
};

import { currentNavigationMenuItemFolderIdState } from '@/navigation-menu-item/common/states/currentNavigationMenuItemFolderIdState';
import { NavigationMenuItemFolderContent } from '@/navigation-menu-item/display/folder/components/NavigationMenuItemFolderContent';
import { useNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useNavigationMenuItems';
import { useShown } from '@/navigation-menu-item/display/shown';
import { MainNavigationDrawerScrollableItems } from '@/navigation/components/MainNavigationDrawerScrollableItems';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

export const MainNavigationDrawerNavigationContent = () => {
  const id = useAtomStateValue(currentNavigationMenuItemFolderIdState);
  const shown = useShown();
  const everybodys = useNavigationMenuItems('workspace');
  const sections = [everybodys, useNavigationMenuItems('favorite')];
  const section = sections.find(({ items }) =>
    items.some((item) => item.id === id),
  );
  const folder = section?.items.find((item) => item.id === id);

  return folder ? (
    <NavigationMenuItemFolderContent
      folderId={folder.id}
      folderName={shown(folder)?.label ?? ''}
      navigationMenuItems={section?.folderChildrenById.get(folder.id) ?? []}
      isOwn={section !== everybodys}
    />
  ) : (
    <MainNavigationDrawerScrollableItems />
  );
};

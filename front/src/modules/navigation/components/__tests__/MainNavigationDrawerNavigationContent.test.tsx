import { render, screen } from '@testing-library/react';
import { NavigationMenuItemType } from 'twenty-shared/types';

import { currentNavigationMenuItemFolderIdState } from '@/navigation-menu-item/common/states/currentNavigationMenuItemFolderIdState';
import { navigationMenuItemsState } from '@/navigation-menu-item/common/states/navigationMenuItemsState';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { MainNavigationDrawerNavigationContent } from '@/navigation/components/MainNavigationDrawerNavigationContent';
import { around } from '@/records/__tests__/cell';

it.each([
  ["everybody's menu", undefined, 0],
  ["somebody's own favourites", 'sven', 1],
])('takes away with a press only what stands in a folder of %s or not', (_, userWorkspaceId, count) => {
  const { store, World } = around([]);
  store.set(navigationMenuItemsState.atom, [
    {
      id: 'folder',
      type: NavigationMenuItemType.FOLDER,
      name: 'More',
      position: 0,
      userWorkspaceId,
    },
    {
      id: 'link',
      type: NavigationMenuItemType.LINK,
      name: 'The web',
      link: 'https://example.test',
      folderId: 'folder',
      position: 0,
      userWorkspaceId,
    },
  ] as NavigationMenuItem[]);
  store.set(currentNavigationMenuItemFolderIdState.atom, 'folder');
  render(<MainNavigationDrawerNavigationContent />, { wrapper: World });

  expect(screen.getByText('The web')).toBeVisible();
  expect(
    screen.queryAllByRole('button', { name: 'Ta bort från favoriter' }),
  ).toHaveLength(count);
});

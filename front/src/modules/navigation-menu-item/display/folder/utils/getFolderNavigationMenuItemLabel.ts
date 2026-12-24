import { t } from '@lingui/core/macro';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { word } from '~/areas/word';

/** Folders that came with the program have English names, which are said in the reader's language. */
export const getFolderNavigationMenuItemLabel = (
  item: Pick<NavigationMenuItem, 'name'>,
): string => (item.name ? word(item.name) : t`Folder`);

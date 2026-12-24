import { type NavigationMenuItemType } from 'twenty-shared/types';

/** One line of the menu or of somebody's favourites, as the screens read it. */
export type NavigationMenuItem = {
  id: string;
  type: NavigationMenuItemType;
  position: number;
  name?: string | null;
  icon?: string | null;
  color?: string | null;
  folderId?: string | null;
  /** Whose favourite it is. One of everybody's has nobody. */
  userWorkspaceId?: string | null;
  link?: string | null;
  viewId?: string | null;
  targetObjectMetadataId?: string | null;
  targetRecordId?: string | null;
  targetRecordIdentifier?: { id: string; labelIdentifier: string } | null;
};

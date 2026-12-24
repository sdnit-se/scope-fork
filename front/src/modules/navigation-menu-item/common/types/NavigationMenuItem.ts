import { type NavigationMenuItemType } from 'twenty-shared/types';

/** One line of the menu or of somebody's favourites, as it is kept. `shownAs` says what one sees of it. */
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
  /** The kind that it is the list of, or that the record is of. */
  kind?: string | null;
  record?: { id: string; name: string } | null;
};

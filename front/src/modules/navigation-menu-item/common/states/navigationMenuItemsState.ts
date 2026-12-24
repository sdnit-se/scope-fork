import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

/** The menu that everybody has, and one's own favourites. */
export const navigationMenuItemsState = createAtomState<NavigationMenuItem[]>({
  key: 'navigationMenuItemsState',
  defaultValue: [],
});

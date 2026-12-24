import { useAtomValue } from 'jotai';

import { objectColorsDraftState } from '@/layout-customization/states/objectColorsDraftState';
import { useNavigationMenuItemsDraftState } from '@/navigation-menu-item/edit/hooks/useNavigationMenuItemsDraftState';
import { kindsState } from '@/records/kinds';
import { draftsState, pageChanges, pagesState } from '@/records/page/pages';

export const useIsLayoutCustomizationDirty = () => {
  const colors = useAtomValue(objectColorsDraftState.atom);
  const changes = pageChanges(
    useAtomValue(draftsState),
    useAtomValue(pagesState),
    useAtomValue(kindsState),
  );
  const { isDirty: isMenuDirty } = useNavigationMenuItemsDraftState();

  return {
    isDirty:
      Object.keys(colors).length > 0 || changes.length > 0 || isMenuDirty,
  };
};

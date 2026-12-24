import { useAtomValue } from 'jotai';

import { useIsMenuDirty } from '@/navigation-menu-item/edit/hooks/useIsMenuDirty';
import { kindsState } from '@/records/kinds';
import { draftsState, pageChanges, pagesState } from '@/records/page/pages';

export const useIsLayoutCustomizationDirty = () => {
  const changes = pageChanges(
    useAtomValue(draftsState),
    useAtomValue(pagesState),
    useAtomValue(kindsState),
  );
  const isMenuDirty = useIsMenuDirty();

  return { isDirty: isMenuDirty || changes.length > 0 };
};

import { useStore } from 'jotai';
import { useCallback, useState } from 'react';
import { NavigationMenuItemType } from 'twenty-shared/types';

import { useExitLayoutCustomizationMode } from '@/layout-customization/hooks/useExitLayoutCustomizationMode';
import { arrangedFromState } from '@/layout-customization/states/arrangedFromState';
import { objectColorsDraftState } from '@/layout-customization/states/objectColorsDraftState';
import { navigationMenuItemsDraftState } from '@/navigation-menu-item/common/states/navigationMenuItemsDraftState';
import { useSaveNavigationMenuItemsDraft } from '@/navigation-menu-item/edit/hooks/useSaveNavigationMenuItemsDraft';
import { kindsState } from '@/records/kinds';
import { draftsState, pageChanges, pagesState } from '@/records/page/pages';
import { useSorry } from '@/records/useSave';

/**
 * Saves what somebody has arranged, the menu and the pages in one call. When it is refused it says why, and all of it stays to be
 * mended or cancelled.
 */
export const useSaveLayoutCustomization = () => {
  const store = useStore();
  const sorry = useSorry();
  const [isSaving, setIsSaving] = useState(false);
  const { saveDraft } = useSaveNavigationMenuItemsDraft();
  const { exitLayoutCustomizationMode } = useExitLayoutCustomizationMode();

  const save = useCallback(async () => {
    setIsSaving(true);
    try {
      const colors = store.get(objectColorsDraftState.atom);
      store.set(
        navigationMenuItemsDraftState.atom,
        (draft) =>
          draft?.map((item) => {
            const color = colors[item.targetObjectMetadataId ?? ''];

            return item.type === NavigationMenuItemType.OBJECT && color
              ? { ...item, color }
              : item;
          }) ?? null,
      );
      await saveDraft(
        pageChanges(
          store.get(draftsState),
          store.get(arrangedFromState)?.pages ?? store.get(pagesState),
          store.get(kindsState),
        ),
      );
      exitLayoutCustomizationMode();
    } catch (error) {
      sorry(error);
    } finally {
      setIsSaving(false);
    }
  }, [store, sorry, saveDraft, exitLayoutCustomizationMode]);

  return { save, isSaving };
};

import { useStore } from 'jotai';
import { useCallback, useState } from 'react';
import { type Change, scope } from 'scope';

import { useSaveCommandMenuItemsDraft } from '@/command-menu-item/edit/hooks/useSaveCommandMenuItemsDraft';
import { useExitLayoutCustomizationMode } from '@/layout-customization/hooks/useExitLayoutCustomizationMode';
import { objectColorsDraftState } from '@/layout-customization/states/objectColorsDraftState';
import { useSaveNavigationMenuItemsDraft } from '@/navigation-menu-item/edit/hooks/useSaveNavigationMenuItemsDraft';
import { kindsState } from '@/records/kinds';
import { draftsState, pageChanges, pagesState } from '@/records/page/pages';
import { useSorry } from '@/records/useSave';

/** Saves what somebody has arranged. When it is refused it says why, and all of it stays to be mended or cancelled. */
export const useSaveLayoutCustomization = () => {
  const store = useStore();
  const sorry = useSorry();
  const [isSaving, setIsSaving] = useState(false);
  const { saveDraft } = useSaveNavigationMenuItemsDraft();
  const { saveCommandMenuItemsDraft } = useSaveCommandMenuItemsDraft();
  const { exitLayoutCustomizationMode } = useExitLayoutCustomizationMode();

  const save = useCallback(async () => {
    const changes: Change[] = [
      ...pageChanges(
        store.get(draftsState),
        store.get(pagesState),
        store.get(kindsState),
      ),
      ...Object.entries(store.get(objectColorsDraftState.atom)).map(
        ([name, color]) => ({
          kind: 'kind',
          where: { field: 'name', is: name },
          set: { color },
        }),
      ),
    ];
    setIsSaving(true);
    try {
      if (changes.length > 0) await scope.change(changes);
      await saveDraft();
      await saveCommandMenuItemsDraft();
      exitLayoutCustomizationMode();
    } catch (error) {
      sorry(error);
    } finally {
      setIsSaving(false);
    }
  }, [
    store,
    sorry,
    saveDraft,
    saveCommandMenuItemsDraft,
    exitLayoutCustomizationMode,
  ]);

  return { save, isSaving };
};

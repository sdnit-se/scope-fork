import { useStore } from 'jotai';
import { useCallback } from 'react';

import { arrangedFromState } from '@/layout-customization/states/arrangedFromState';
import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { navigationMenuItemsDraftState } from '@/navigation-menu-item/common/states/navigationMenuItemsDraftState';
import { navigationMenuItemsState } from '@/navigation-menu-item/common/states/navigationMenuItemsState';
import { pagesState } from '@/records/page/pages';
import { useHasPermissionFlag } from '@/settings/roles/hooks/useHasPermissionFlag';
import { PermissionFlagType } from '~/types/old';

export const useEnterLayoutCustomizationMode = () => {
  const store = useStore();
  const hasLayoutsPermission = useHasPermissionFlag(PermissionFlagType.LAYOUTS);

  const enterLayoutCustomizationMode = useCallback((): boolean => {
    if (!hasLayoutsPermission) {
      return false;
    }

    const isLayoutCustomizationModeAlreadyEnabled = store.get(
      isLayoutCustomizationModeEnabledState.atom,
    );

    if (isLayoutCustomizationModeAlreadyEnabled) {
      return true;
    }

    const workspaceNavigationMenuItems = store
      .get(navigationMenuItemsState.atom)
      .filter(({ userWorkspaceId }) => !userWorkspaceId);
    store.set(navigationMenuItemsDraftState.atom, workspaceNavigationMenuItems);
    store.set(arrangedFromState, {
      items: workspaceNavigationMenuItems,
      pages: store.get(pagesState),
    });

    store.set(isLayoutCustomizationModeEnabledState.atom, true);

    return true;
  }, [hasLayoutsPermission, store]);

  return { enterLayoutCustomizationMode };
};

import { useStore } from 'jotai';
import { useCallback } from 'react';

import { arrangedFromState } from '@/layout-customization/states/arrangedFromState';
import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { navigationMenuItemsDraftState } from '@/navigation-menu-item/common/states/navigationMenuItemsDraftState';
import { navigationMenuItemsSelector } from '@/navigation-menu-item/common/states/navigationMenuItemsSelector';
import { filterWorkspaceNavigationMenuItems } from '@/navigation-menu-item/common/utils/filterWorkspaceNavigationMenuItems';
import { pagesState } from '@/records/page/pages';
import { useHasPermissionFlag } from '@/settings/roles/hooks/useHasPermissionFlag';

import { PermissionFlagType } from '~/generated-metadata/graphql';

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

    const prefetchNavigationMenuItems = store.get(
      navigationMenuItemsSelector.atom,
    );
    const workspaceNavigationMenuItems = filterWorkspaceNavigationMenuItems(
      prefetchNavigationMenuItems,
    );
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

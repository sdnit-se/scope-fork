import { navigationMenuItemsDraftState } from '@/navigation-menu-item/common/states/navigationMenuItemsDraftState';
import { navigationMenuItemsState } from '@/navigation-menu-item/common/states/navigationMenuItemsState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { isDeeplyEqual } from '~/utils/isDeeplyEqual';

/** Whether the menu that somebody arranges is another than everybody has. */
export const useIsMenuDirty = () => {
  const draft = useAtomStateValue(navigationMenuItemsDraftState);
  const kept = useAtomStateValue(navigationMenuItemsState).filter(
    ({ userWorkspaceId }) => !userWorkspaceId,
  );

  return draft !== null && !isDeeplyEqual(draft, kept);
};

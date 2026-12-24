import { useLingui } from '@lingui/react/macro';
import { type NavigationMenuItemType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { v4 } from 'uuid';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { useChangeMenu } from '@/navigation-menu-item/common/hooks/useChangeMenu';
import { navigationMenuItemsDraftState } from '@/navigation-menu-item/common/states/navigationMenuItemsDraftState';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { type NavigationMenuItemSection } from '@/navigation-menu-item/common/types/NavigationMenuItemSection';
import { computeInsertIndexAndPosition } from '@/navigation-menu-item/common/utils/computeInsertIndexAndPosition';
import { useNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useNavigationMenuItems';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useSetAtomState } from '@/ui/utilities/state/jotai/hooks/useSetAtomState';

export type NewNavigationMenuItemInput = Omit<
  NavigationMenuItem,
  'id' | 'position' | 'folderId' | 'userWorkspaceId'
>;

type CreateItemOptions = {
  targetFolderId?: string | null;
  targetIndex?: number;
};

// Workspace edits stay in the layout draft; favorites persist immediately.
// Mutation hooks roll back failed optimistic updates, so report errors here.
export const useNavigationMenuItemEditController = (
  section: NavigationMenuItemSection,
) => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const { items: currentItems } = useNavigationMenuItems(section);
  const me = useAtomStateValue(currentWorkspaceMemberState);
  const setNavigationMenuItemsDraft = useSetAtomState(
    navigationMenuItemsDraftState,
  );
  const changeMenu = useChangeMenu();

  const isDraftMode = section === 'workspace';
  const targetUserWorkspaceId = isDraftMode ? undefined : me?.id;

  const createItem = (
    input: NewNavigationMenuItemInput,
    { targetFolderId, targetIndex }: CreateItemOptions = {},
  ): string => {
    const folderId = targetFolderId ?? null;
    const itemsInFolder = currentItems.filter(
      (item) => (item.folderId ?? null) === folderId,
    );
    const index = targetIndex ?? itemsInFolder.length;
    const { flatIndex, position } = computeInsertIndexAndPosition(
      currentItems,
      folderId,
      index,
    );

    const id = v4();
    const newItem: NavigationMenuItem = {
      ...input,
      id,
      position,
      folderId,
      userWorkspaceId: targetUserWorkspaceId,
    };

    if (isDraftMode) {
      setNavigationMenuItemsDraft((draft) => {
        const current = draft ?? currentItems;
        return [
          ...current.slice(0, flatIndex),
          newItem,
          ...current.slice(flatIndex),
        ];
      });
      return id;
    }

    if (isDefined(targetUserWorkspaceId)) {
      void changeMenu({
        make: [newItem],
      }).catch(() =>
        enqueueToast({
          status: 'error',
          children: t`Couldn't add to favorites`,
        }),
      );
    } else {
      enqueueToast({
        status: 'error',
        children: t`Couldn't add to favorites`,
      });
    }

    return id;
  };

  const updateItem = async (
    id: string,
    update: Partial<NavigationMenuItem>,
  ): Promise<void> => {
    if (isDraftMode) {
      setNavigationMenuItemsDraft((draft) =>
        isDefined(draft)
          ? draft.map((item) =>
              item.id === id ? { ...item, ...update } : item,
            )
          : draft,
      );
      return;
    }

    try {
      await changeMenu({ set: [{ ...update, id }] });
    } catch {
      enqueueToast({ status: 'error', children: t`Couldn't update favorite` });
    }
  };

  const deleteItems = async (ids: string[]): Promise<void> => {
    if (isDraftMode) {
      setNavigationMenuItemsDraft((draft) =>
        isDefined(draft)
          ? draft.filter((item) => !ids.includes(item.id))
          : draft,
      );
      return;
    }

    try {
      await changeMenu({ gone: ids });
    } catch {
      enqueueToast({ status: 'error', children: t`Couldn't remove favorite` });
    }
  };

  return {
    currentItems,
    isDraftMode,
    targetUserWorkspaceId,
    createItem,
    updateItem,
    deleteItems,
  };
};

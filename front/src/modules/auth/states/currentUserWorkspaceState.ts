import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';
import { type PermissionFlagType } from '~/types/old';

/** What whoever is signed in may do. */
export type CurrentUserWorkspace = {
  permissionFlags: PermissionFlagType[];
};

export const currentUserWorkspaceState =
  createAtomState<CurrentUserWorkspace | null>({
    key: 'currentUserWorkspaceState',
    defaultValue: null,
  });

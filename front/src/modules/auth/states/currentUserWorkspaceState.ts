import { type CurrentUserWorkspaceObjectPermissions } from '@/auth/types/CurrentUserWorkspaceObjectPermissions';
import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';
import { type PermissionFlagType } from '~/generated-metadata/graphql';

/** What whoever is signed in may do. */
export type CurrentUserWorkspace = {
  permissionFlags: PermissionFlagType[];
  objectsPermissions: CurrentUserWorkspaceObjectPermissions[];
};

export const currentUserWorkspaceState =
  createAtomState<CurrentUserWorkspace | null>({
    key: 'currentUserWorkspaceState',
    defaultValue: null,
  });

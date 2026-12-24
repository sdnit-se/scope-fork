import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';
import { type PartialWorkspaceMember } from '@/settings/roles/types/RoleWithPartialMembers';

export const currentWorkspaceDeletedMembersState = createAtomState<
  PartialWorkspaceMember[]
>({
  key: 'currentWorkspaceDeletedMembersState',
  defaultValue: [],
});

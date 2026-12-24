import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';
import { type DeletedWorkspaceMember } from '~/types/old';

export const currentWorkspaceDeletedMembersState = createAtomState<
  DeletedWorkspaceMember[]
>({
  key: 'currentWorkspaceDeletedMembersState',
  defaultValue: [],
});

import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

export type CurrentWorkspace = {
  displayName: string;
  isInternalMessagesImportEnabled: boolean;
};

export const currentWorkspaceState = createAtomState<CurrentWorkspace | null>({
  key: 'currentWorkspaceState',
  defaultValue: null,
});

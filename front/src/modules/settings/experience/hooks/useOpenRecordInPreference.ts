import { scope } from 'scope';
import { OpenRecordIn } from 'twenty-shared/types';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { DEFAULT_OPEN_RECORD_IN_PREFERENCE } from '@/object-record/record-index/constants/DefaultOpenRecordInPreference';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

const setOpenRecordInPreference = async (value: OpenRecordIn) => {
  await scope.act('profile.change', {
    opens: value === OpenRecordIn.RECORD_PAGE ? 'page' : 'beside',
  });
};

export const useOpenRecordInPreference = () => ({
  openRecordInPreference:
    useAtomStateValue(currentWorkspaceMemberState)?.openRecordIn ??
    DEFAULT_OPEN_RECORD_IN_PREFERENCE,
  setOpenRecordInPreference,
});

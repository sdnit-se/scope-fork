import { useStore } from 'jotai';
import { useCallback } from 'react';

import { recordIndexAllRecordIdsComponentSelector } from '@/object-record/record-index/states/selectors/recordIndexAllRecordIdsComponentSelector';
import { useResetRecordSelection } from '@/object-record/record-selection/hooks/useResetRecordSelection';
import { useChangeRecordSelection } from '@/object-record/record-selection/hooks/useChangeRecordSelection';
import { recordSelectionRangeComponentState } from '@/object-record/record-selection/states/recordSelectionRangeComponentState';
import { allRecordsSelectedStatusComponentSelector } from '@/object-record/record-selection/states/selectors/allRecordsSelectedStatusComponentSelector';
import { useAtomComponentSelectorCallbackState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentSelectorCallbackState';
import { useAtomComponentStateCallbackState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateCallbackState';

export const useSelectAllRecords = (recordIndexId?: string) => {
  const allRecordsSelectedStatus = useAtomComponentSelectorCallbackState(
    allRecordsSelectedStatusComponentSelector,
    recordIndexId,
  );

  const changeRecordSelection = useChangeRecordSelection(recordIndexId);

  const allRecordIds = useAtomComponentSelectorCallbackState(
    recordIndexAllRecordIdsComponentSelector,
    recordIndexId,
  );

  const recordSelectionRange = useAtomComponentStateCallbackState(
    recordSelectionRangeComponentState,
    recordIndexId,
  );

  const { resetRecordSelection } = useResetRecordSelection(recordIndexId);

  const store = useStore();

  const selectAllRecords = useCallback(() => {
    if (store.get(allRecordsSelectedStatus) === 'all') {
      resetRecordSelection();
      return false;
    }

    changeRecordSelection({ select: store.get(allRecordIds) });

    store.set(recordSelectionRange, null);

    return true;
  }, [
    allRecordsSelectedStatus,
    allRecordIds,
    recordSelectionRange,
    resetRecordSelection,
    changeRecordSelection,
    store,
  ]);

  return {
    selectAllRecords,
  };
};

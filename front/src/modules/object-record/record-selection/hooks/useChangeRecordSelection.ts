import { atom, useStore } from 'jotai';
import { useCallback } from 'react';

import { isRecordSelectedComponentFamilyState } from '@/object-record/record-selection/states/isRecordSelectedComponentFamilyState';
import { useAtomComponentFamilyStateCallbackState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentFamilyStateCallbackState';

export const useChangeRecordSelection = (recordIndexId?: string) => {
  const store = useStore();
  const isSelected = useAtomComponentFamilyStateCallbackState(
    isRecordSelectedComponentFamilyState,
    recordIndexId,
  );

  return useCallback(
    ({
      select = [],
      unselect = [],
    }: {
      select?: string[];
      unselect?: string[];
    }) =>
      store.set(
        atom(null, (_, set) => {
          for (const id of unselect) {
            set(isSelected(id), false);
          }
          for (const id of select) {
            set(isSelected(id), true);
          }
        }),
      ),
    [isSelected, store],
  );
};

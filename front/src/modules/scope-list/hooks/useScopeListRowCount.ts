import { useStore } from 'jotai';
import { useLayoutEffect } from 'react';

import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { type ScopeListRowsState } from '@/scope-list/hooks/useScopeListRows';
import { scopeListRowCountComponentState } from '@/scope-list/states/scopeListRowCountComponentState';

export const useScopeListRowCount = (
  rowsState: ScopeListRowsState,
  shownRowCount: number,
) => {
  const { recordIndexId } = useRecordIndexContextOrThrow();
  const store = useStore();
  const rowCount = scopeListRowCountComponentState.atomFamily({
    instanceId: recordIndexId,
  });

  useLayoutEffect(() => {
    store.set(
      rowCount,
      rowsState.status === 'failed'
        ? 'table'
        : rowsState.status === 'loaded' && rowsState.isComplete
          ? shownRowCount
          : 'loading',
    );
  }, [store, rowCount, rowsState, shownRowCount]);

  useLayoutEffect(
    () => () => store.set(rowCount, 'loading'),
    [store, rowCount],
  );
};

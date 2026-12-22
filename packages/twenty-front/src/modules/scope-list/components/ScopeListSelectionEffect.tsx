import { useAtomValue, useStore } from 'jotai';
import { useLayoutEffect } from 'react';

import { getObjectTypename } from '@/object-record/cache/utils/getObjectTypename';
import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { useChangeRecordSelection } from '@/object-record/record-selection/hooks/useChangeRecordSelection';
import { useResetRecordSelection } from '@/object-record/record-selection/hooks/useResetRecordSelection';
import { recordSelectionRangeComponentState } from '@/object-record/record-selection/states/recordSelectionRangeComponentState';
import { selectedRecordIdsComponentSelector } from '@/object-record/record-selection/states/selectors/selectedRecordIdsComponentSelector';
import { useUpsertRecordsInStore } from '@/object-record/record-store/hooks/useUpsertRecordsInStore';
import { scopeListRecordIdsComponentState } from '@/scope-list/states/scopeListRecordIdsComponentState';
import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';

type ScopeListSelectionEffectProps = {
  rows: ScopeListRow[];
};

export const ScopeListSelectionEffect = ({
  rows,
}: ScopeListSelectionEffectProps) => {
  const { recordIndexId, objectNameSingular } = useRecordIndexContextOrThrow();
  const store = useStore();
  const listIds = scopeListRecordIdsComponentState.atomFamily({
    instanceId: recordIndexId,
  });
  const selection = selectedRecordIdsComponentSelector.selectorFamily({
    instanceId: recordIndexId,
  });
  const selectedIds = useAtomValue(selection);
  const { resetRecordSelection } = useResetRecordSelection();
  const changeRecordSelection = useChangeRecordSelection();
  const { upsertRecordsInStore } = useUpsertRecordsInStore();

  useLayoutEffect(() => {
    resetRecordSelection();

    return () => {
      resetRecordSelection();
      store.set(listIds, undefined);
    };
  }, [store, listIds, resetRecordSelection]);

  useLayoutEffect(() => {
    const ids = rows.map((row) => row.id);
    const shown = new Set(ids);
    const previous = new Set(store.get(listIds));
    const selected = store.get(selection);

    const range = recordSelectionRangeComponentState.atomFamily({
      instanceId: recordIndexId,
    });
    const anchor = store.get(range)?.anchorRecordId;

    if (anchor && !shown.has(anchor)) {
      store.set(range, null);
    }

    changeRecordSelection({
      unselect: [
        ...selected.filter((id) => !shown.has(id)),
        ...ids.filter((id) => !previous.has(id)),
      ],
    });
    store.set(listIds, ids);
  }, [store, listIds, selection, recordIndexId, rows, changeRecordSelection]);

  useLayoutEffect(() => {
    if (selectedIds.length > 0) {
      upsertRecordsInStore({
        partialRecords: selectedIds.map((id) => ({
          id,
          __typename: getObjectTypename(objectNameSingular),
        })),
        recordGqlFields: { id: true },
      });
    }
  }, [selectedIds, objectNameSingular, upsertRecordsInStore]);

  return null;
};

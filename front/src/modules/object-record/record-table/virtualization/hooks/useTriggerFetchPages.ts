import { useStore } from 'jotai';
import { useCallback } from 'react';
import { getContiguousIncrementalValues, isDefined } from 'twenty-shared/utils';
import { useDebouncedCallback } from 'use-debounce';

import { useLazyFindManyRecordsWithOffset } from '@/object-record/hooks/useLazyFindManyRecordsWithOffset';
import { recordIndexRecordIdsByGroupComponentFamilyState } from '@/object-record/record-index/states/recordIndexRecordIdsByGroupComponentFamilyState';
import { NO_RECORD_GROUP_FAMILY_KEY } from '@/object-record/record-index/states/selectors/recordIndexAllRecordIdsComponentSelector';
import { useUpsertRecordsInStore } from '@/object-record/record-store/hooks/useUpsertRecordsInStore';
import { useRecordTableContextOrThrow } from '@/object-record/record-table/contexts/RecordTableContext';
import { TABLE_VIRTUALIZATION_NUMBER_OF_RECORDS_PER_PAGE } from '@/object-record/record-table/virtualization/constants/TableVirtualizationNumberOfRecordsPerPage';
import { useLoadRecordsAtRowIndexes } from '@/object-record/record-table/virtualization/hooks/useLoadRecordsAtRowIndexes';
import { lastScrollPositionComponentState } from '@/object-record/record-table/virtualization/states/lastScrollPositionComponentState';
import { numberOfPendingPageFetchesComponentState } from '@/object-record/record-table/virtualization/states/numberOfPendingPageFetchesComponentState';
import { totalNumberOfRowsComponentState } from '@/object-record/record-table/virtualization/states/totalNumberOfRowsComponentState';
import { getPagesWithUnloadedRows } from '@/object-record/record-table/virtualization/utils/getPagesWithUnloadedRows';
import { getVirtualizationOverscanWindow } from '@/object-record/record-table/virtualization/utils/getVirtualizationOverscanWindow';
import { useScrollWrapperHTMLElement } from '@/ui/utilities/scroll/hooks/useScrollWrapperHTMLElement';
import { useAtomComponentFamilyStateCallbackState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentFamilyStateCallbackState';
import { useAtomComponentStateCallbackState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateCallbackState';
import { scheduleIdleCallback } from '~/utils/scheduleIdleCallback';

const TIME_BETWEEN_TWO_REQUESTS = 25;
const RECORDS_PER_REQUEST = 50;
const MAXIMUM_WAIT_FOR_IDLE_IN_MS = 500;

export const useTriggerFetchPages = () => {
  const { objectNameSingular } = useRecordTableContextOrThrow();
  const { getScrollWrapperElement } = useScrollWrapperHTMLElement();
  const store = useStore();

  const { upsertRecordsInStore } = useUpsertRecordsInStore();
  const { loadRecordsAtRowIndexes } = useLoadRecordsAtRowIndexes();

  const { findManyRecordsLazyWithOffset } = useLazyFindManyRecordsWithOffset({
    objectNameSingular,
  });

  const totalNumberOfRowsCallbackState = useAtomComponentStateCallbackState(
    totalNumberOfRowsComponentState,
  );

  const lastScrollPositionCallbackState = useAtomComponentStateCallbackState(
    lastScrollPositionComponentState,
  );

  const numberOfPendingPageFetchesCallbackState =
    useAtomComponentStateCallbackState(
      numberOfPendingPageFetchesComponentState,
    );

  const recordIdsByGroupCallbackState =
    useAtomComponentFamilyStateCallbackState(
      recordIndexRecordIdsByGroupComponentFamilyState,
    );

  const triggerFetchPagesWithoutDebounce = useCallback(
    async ({
      shouldRefetchLoadedPages = false,
    }: { shouldRefetchLoadedPages?: boolean } = {}) => {
      const totalNumberOfRows = store.get(totalNumberOfRowsCallbackState) ?? 0;

      const { overscanPageAtBottom, overscanPageAtTop } =
        getVirtualizationOverscanWindow({
          scrollPosition: store.get(lastScrollPositionCallbackState),
          scrollWrapperHeight:
            getScrollWrapperElement().scrollWrapperElement?.clientHeight ?? 0,
          totalNumberOfRows,
        });

      const pagesInOverscanWindow = getContiguousIncrementalValues(
        overscanPageAtBottom - overscanPageAtTop,
        overscanPageAtTop,
      );

      const pagesToFetch = shouldRefetchLoadedPages
        ? pagesInOverscanWindow
        : getPagesWithUnloadedRows({
            pages: pagesInOverscanWindow,
            recordIdsByRowIndex: store.get(
              recordIdsByGroupCallbackState(NO_RECORD_GROUP_FAMILY_KEY),
            ),
            totalNumberOfRows,
          });

      const firstPageToFetch = pagesToFetch.at(0);
      const lastPageToFetch = pagesToFetch.at(-1);

      if (!isDefined(firstPageToFetch) || !isDefined(lastPageToFetch)) {
        return;
      }

      const startingRowIndexToFetch =
        firstPageToFetch * TABLE_VIRTUALIZATION_NUMBER_OF_RECORDS_PER_PAGE;

      const numberOfRecordsToFetch =
        (lastPageToFetch - firstPageToFetch + 1) *
        TABLE_VIRTUALIZATION_NUMBER_OF_RECORDS_PER_PAGE;

      store.set(numberOfPendingPageFetchesCallbackState, (count) => count + 1);

      try {
        const chunkStartingRowIndexes = getContiguousIncrementalValues(
          Math.ceil(numberOfRecordsToFetch / RECORDS_PER_REQUEST),
        ).map((chunk) => startingRowIndexToFetch + chunk * RECORDS_PER_REQUEST);

        let previousChunkApplied = Promise.resolve();

        await Promise.all(
          chunkStartingRowIndexes.map(async (chunkStartingRowIndex) => {
            const { records } = await findManyRecordsLazyWithOffset(
              Math.min(
                RECORDS_PER_REQUEST,
                startingRowIndexToFetch +
                  numberOfRecordsToFetch -
                  chunkStartingRowIndex,
              ),
              chunkStartingRowIndex,
            );

            if (!isDefined(records)) {
              return;
            }

            const chunkApplied = previousChunkApplied
              .then(
                () =>
                  new Promise<void>((resolve) =>
                    scheduleIdleCallback(resolve, {
                      timeout: MAXIMUM_WAIT_FOR_IDLE_IN_MS,
                    }),
                  ),
              )
              .then(() => {
                upsertRecordsInStore({ partialRecords: records });

                loadRecordsAtRowIndexes({
                  records,
                  startingRowIndex: chunkStartingRowIndex,
                });
              });

            previousChunkApplied = chunkApplied;

            await chunkApplied;
          }),
        );
      } finally {
        store.set(
          numberOfPendingPageFetchesCallbackState,
          (count) => count - 1,
        );
      }
    },
    [
      findManyRecordsLazyWithOffset,
      lastScrollPositionCallbackState,
      loadRecordsAtRowIndexes,
      numberOfPendingPageFetchesCallbackState,
      recordIdsByGroupCallbackState,
      getScrollWrapperElement,
      store,
      totalNumberOfRowsCallbackState,
      upsertRecordsInStore,
    ],
  );

  const triggerFetchPages = useDebouncedCallback(
    triggerFetchPagesWithoutDebounce,
    TIME_BETWEEN_TWO_REQUESTS,
    { maxWait: 2000 },
  );

  return { triggerFetchPages, triggerFetchPagesWithoutDebounce };
};

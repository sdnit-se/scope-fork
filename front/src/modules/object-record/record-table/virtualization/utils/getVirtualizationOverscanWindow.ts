import { RECORD_TABLE_ROW_HEIGHT } from '@/object-record/record-table/constants/RecordTableRowHeight';
import { getRowIndexAtViewportMiddle } from '@/object-record/record-table/virtualization/utils/getRowIndexAtViewportMiddle';
import { TABLE_VIRTUALIZATION_MAX_NUMBER_OF_ROWS_LOADED_AT_ONCE } from '@/object-record/record-table/virtualization/constants/TableVirtualizationMaxNumberOfRowsLoadedAtOnce';
import { TABLE_VIRTUALIZATION_NUMBER_OF_OVERSCAN_PAGES } from '@/object-record/record-table/virtualization/constants/TableVirtualizationNumberOfOverscanPages';
import { TABLE_VIRTUALIZATION_NUMBER_OF_RECORDS_PER_PAGE } from '@/object-record/record-table/virtualization/constants/TableVirtualizationNumberOfRecordsPerPage';

export const getVirtualizationOverscanWindow = ({
  scrollPosition,
  scrollWrapperHeight,
  totalNumberOfRows,
}: {
  scrollPosition: number;
  scrollWrapperHeight: number;
  totalNumberOfRows: number;
}) => {
  const rowIndexAtTheMiddleOfTheTable = getRowIndexAtViewportMiddle({
    scrollTop: scrollPosition,
    viewportHeight: Math.min(
      scrollWrapperHeight,
      40 * (RECORD_TABLE_ROW_HEIGHT + 1),
    ),
  });

  const pageForRowIndex = Math.ceil(
    rowIndexAtTheMiddleOfTheTable /
      TABLE_VIRTUALIZATION_NUMBER_OF_RECORDS_PER_PAGE,
  );

  const maxPage = Math.ceil(
    totalNumberOfRows / TABLE_VIRTUALIZATION_NUMBER_OF_RECORDS_PER_PAGE,
  );

  const isWholeListInWindow =
    totalNumberOfRows <= TABLE_VIRTUALIZATION_MAX_NUMBER_OF_ROWS_LOADED_AT_ONCE;

  const overscanPageAtTop = isWholeListInWindow
    ? 0
    : Math.max(
        0,
        pageForRowIndex - TABLE_VIRTUALIZATION_NUMBER_OF_OVERSCAN_PAGES,
      );

  const overscanPageAtBottom = isWholeListInWindow
    ? maxPage
    : Math.min(
        maxPage,
        pageForRowIndex + TABLE_VIRTUALIZATION_NUMBER_OF_OVERSCAN_PAGES,
      );

  const firstRowIndexInOverscanWindow =
    overscanPageAtTop * TABLE_VIRTUALIZATION_NUMBER_OF_RECORDS_PER_PAGE;

  const lastRowIndexInOverscanWindow =
    overscanPageAtBottom * TABLE_VIRTUALIZATION_NUMBER_OF_RECORDS_PER_PAGE;

  return {
    overscanPageAtTop,
    overscanPageAtBottom,
    firstRowIndexInOverscanWindow,
    lastRowIndexInOverscanWindow,
  };
};

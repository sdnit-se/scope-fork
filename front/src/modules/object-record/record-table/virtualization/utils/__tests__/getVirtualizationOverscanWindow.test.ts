import { RECORD_TABLE_ROW_HEIGHT } from '@/object-record/record-table/constants/RecordTableRowHeight';
import { TABLE_VIRTUALIZATION_MAX_NUMBER_OF_ROWS_LOADED_AT_ONCE } from '@/object-record/record-table/virtualization/constants/TableVirtualizationMaxNumberOfRowsLoadedAtOnce';
import { getVirtualizationOverscanWindow } from '@/object-record/record-table/virtualization/utils/getVirtualizationOverscanWindow';

const ROW_HEIGHT = RECORD_TABLE_ROW_HEIGHT + 1;

describe('getVirtualizationOverscanWindow', () => {
  it('covers every row of a list at or under the limit, wherever it is scrolled', () => {
    expect(
      getVirtualizationOverscanWindow({
        scrollPosition: 200 * ROW_HEIGHT,
        scrollWrapperHeight: 20 * ROW_HEIGHT,
        totalNumberOfRows: 420,
      }),
    ).toMatchObject({ overscanPageAtTop: 0, overscanPageAtBottom: 42 });
  });

  it('covers only the pages around the viewport of a longer list', () => {
    const { overscanPageAtTop, overscanPageAtBottom } =
      getVirtualizationOverscanWindow({
        scrollPosition: 3000 * ROW_HEIGHT,
        scrollWrapperHeight: 20 * ROW_HEIGHT,
        totalNumberOfRows:
          TABLE_VIRTUALIZATION_MAX_NUMBER_OF_ROWS_LOADED_AT_ONCE + 2000,
      });

    expect(overscanPageAtTop).toBeGreaterThan(290);
    expect(overscanPageAtBottom - overscanPageAtTop).toBe(14);
  });
});

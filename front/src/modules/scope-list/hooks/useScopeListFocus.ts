import { useAtomValue } from 'jotai';
import { useCallback, useLayoutEffect, useState } from 'react';
import { isDefined } from 'twenty-shared/utils';

import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { RECORD_TABLE_COLUMN_CHECKBOX_WIDTH } from '@/object-record/record-table/constants/RecordTableColumnCheckboxWidth';
import { useFocusedRecordTableRow } from '@/object-record/record-table/hooks/useFocusedRecordTableRow';
import { useFocusRecordTableCell } from '@/object-record/record-table/record-table-cell/hooks/useFocusRecordTableCell';
import { useUnfocusRecordTableCell } from '@/object-record/record-table/record-table-cell/hooks/useUnfocusRecordTableCell';
import { getRecordTableCellFocusId } from '@/object-record/record-table/record-table-cell/utils/getRecordTableCellFocusId';
import { getRecordTableRowFocusId } from '@/object-record/record-table/record-table-row/utils/getRecordTableRowFocusId';
import { focusedRecordTableRowIndexComponentState } from '@/object-record/record-table/states/focusedRecordTableRowIndexComponentState';
import { recordTableFocusPositionComponentState } from '@/object-record/record-table/states/recordTableFocusPositionComponentState';
import { SCOPE_LIST_ROW_HEIGHT } from '@/scope-list/constants/ScopeListRowHeight';
import { type ScopeListColumn } from '@/scope-list/types/ScopeListColumn';
import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';
import { SIDE_PANEL_FOCUS_ID } from '@/side-panel/constants/SidePanelFocusId';
import { PageFocusId } from '@/types/PageFocusId';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { focusStackState } from '@/ui/utilities/focus/states/focusStackState';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';

export type ScopeListWindow = {
  scroller: HTMLDivElement;
  rows: ScopeListRow[];
  columns: ScopeListColumn[];
  isSelecting: boolean;
  firstRowIndex: number;
};

export const useScopeListFocus = ({
  scroller,
  rows,
  columns,
  isSelecting,
  firstRowIndex,
}: ScopeListWindow) => {
  const { recordIndexId: recordTableId } = useRecordIndexContextOrThrow();
  const surface = useWorkspaceSurface();
  const focusStack = useAtomValue(focusStackState.atom);
  const recordTableFocusPosition = useAtomComponentStateValue(
    recordTableFocusPositionComponentState,
    recordTableId,
  );
  const focusedRecordTableRowIndex = useAtomComponentStateValue(
    focusedRecordTableRowIndexComponentState,
    recordTableId,
  );
  const cell = recordTableFocusPosition;
  const row = focusedRecordTableRowIndex;
  const { focusRecordTableCell } = useFocusRecordTableCell(recordTableId);
  const { unfocusRecordTableCell } = useUnfocusRecordTableCell(recordTableId);
  const {
    focusRecordTableRow,
    unfocusRecordTableRow,
    restoreRecordTableRowFocusFromCellPosition,
  } = useFocusedRecordTableRow(recordTableId);
  const leave = useCallback(() => {
    unfocusRecordTableCell();
    unfocusRecordTableRow();
  }, [unfocusRecordTableCell, unfocusRecordTableRow]);

  useLayoutEffect(() => leave, [leave]);

  const focusId = isDefined(cell)
    ? getRecordTableCellFocusId({ recordTableId, cellPosition: cell })
    : isDefined(row)
      ? getRecordTableRowFocusId({ recordTableId, rowIndex: row })
      : surface.type === 'side-panel'
        ? SIDE_PANEL_FOCUS_ID
        : PageFocusId.RecordIndex;

  const position = cell ?? row;
  const index = cell?.row ?? row ?? -1;
  const [target, setTarget] = useState<{
    position: typeof position;
    recordId?: string;
    fieldId?: string;
  }>({ position: null });
  if (target.position !== position) {
    setTarget({
      position,
      recordId: rows[index]?.id,
      fieldId: isDefined(cell)
        ? columns[cell.column]?.fieldMetadataItem.id
        : undefined,
    });
  }

  const { recordId, fieldId } = target;
  const rowIndex =
    rows[index]?.id === recordId
      ? index
      : rows.findIndex((item) => item.id === recordId);
  const columnIndex = columns.findIndex(
    (column) => column.fieldMetadataItem.id === fieldId,
  );
  const active = focusStack.at(-1)?.focusId === focusId;
  const lostFocus = !focusStack.some((item) => item.focusId === focusId);

  useLayoutEffect(() => {
    if (!isDefined(position)) return;
    if (lostFocus || rowIndex < 0 || (isDefined(cell) && columnIndex < 0)) {
      leave();
    } else if (active) {
      if (
        isDefined(cell) &&
        (cell.row !== rowIndex || cell.column !== columnIndex)
      ) {
        focusRecordTableCell({ row: rowIndex, column: columnIndex });
      } else if (!isDefined(cell) && row !== rowIndex) {
        focusRecordTableRow(rowIndex);
      }
    }
  }, [
    active,
    lostFocus,
    position,
    row,
    cell,
    rowIndex,
    columnIndex,
    focusRecordTableCell,
    focusRecordTableRow,
    leave,
  ]);

  useLayoutEffect(() => {
    if (rowIndex < 0) return;
    const top = rowIndex * SCOPE_LIST_ROW_HEIGHT;
    const footer = scroller.querySelector<HTMLElement>(
      '[data-scope-list-footer]',
    );
    const bottom =
      top + 2 * SCOPE_LIST_ROW_HEIGHT + (footer?.offsetHeight ?? 0);
    scroller.scrollTop = Math.min(
      top,
      Math.max(scroller.scrollTop, bottom - scroller.clientHeight),
    );

    if (columnIndex > 0) {
      const left = columns
        .slice(1, columnIndex)
        .reduce((sum, column) => sum + column.width, 0);
      const frozen =
        columns[0].width +
        (isSelecting ? RECORD_TABLE_COLUMN_CHECKBOX_WIDTH : 0);
      scroller.scrollLeft = Math.min(
        left,
        Math.max(
          scroller.scrollLeft,
          left + frozen + columns[columnIndex].width - scroller.clientWidth,
        ),
      );
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [scroller, recordId, fieldId]);

  useLayoutEffect(() => {
    if (!isDefined(recordId) || rowIndex < firstRowIndex) return;
    const element = scroller.querySelector<HTMLElement>(
      `[data-scope-list-row="${recordId}"]`,
    );
    const focused = isDefined(cell)
      ? element?.children[columnIndex + Number(isSelecting)]
      : element;
    focused?.setAttribute('data-scope-focus', '');
    return () => focused?.removeAttribute('data-scope-focus');
  }, [
    scroller,
    recordId,
    rowIndex,
    columnIndex,
    firstRowIndex,
    cell,
    isSelecting,
  ]);

  return {
    focusId,
    cell,
    rowIndex,
    columnIndex,
    recordId,
    leave,
    focusRecordTableRow,
    focusRecordTableCell,
    restoreRecordTableRowFocusFromCellPosition,
  };
};

import { styled } from '@linaria/react';
import { type ReactNode, type UIEvent, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { isDefined } from 'twenty-shared/utils';

import { RecordListEmptyState } from '@/object-record/record-list/components/RecordListEmptyState';
import { RecordTableCellLoading } from '@/object-record/record-table/record-table-cell/components/RecordTableCellLoading';
import { useOpenRecordContextMenu } from '@/object-record/record-selection/hooks/useOpenRecordContextMenu';
import { RECORD_TABLE_COLUMN_CHECKBOX_WIDTH } from '@/object-record/record-table/constants/RecordTableColumnCheckboxWidth';
import { RECORD_TABLE_ROW_HEIGHT } from '@/object-record/record-table/constants/RecordTableRowHeight';
import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { recordTableWidthComponentState } from '@/object-record/record-table/states/recordTableWidthComponentState';
import { useSetAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useSetAtomComponentState';
import { ScopeListCellTooltip } from '@/scope-list/components/ScopeListCellTooltip';
import { ScopeListKeyboard } from '@/scope-list/components/ScopeListKeyboard';
import { ScopeListRecordRow } from '@/scope-list/components/ScopeListRecordRow';
import { type ScopeListCellClick } from '@/scope-list/types/ScopeListCellClick';
import { SCOPE_LIST_GUTTER_WIDTH } from '@/scope-list/constants/ScopeListGutterWidth';
import { SCOPE_LIST_ROW_HEIGHT } from '@/scope-list/constants/ScopeListRowHeight';
import { SCOPE_LIST_TRAILING_CELL_WIDTH } from '@/scope-list/constants/ScopeListTrailingCellWidth';
import { type ScopeListCellContext } from '@/scope-list/types/ScopeListCellContext';
import { type ScopeListColumn } from '@/scope-list/types/ScopeListColumn';
import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';

const OVERSCAN_ROWS = 10;

const StyledScrollContainer = styled.div`
  height: 100%;
  margin-left: ${SCOPE_LIST_GUTTER_WIDTH}px;
  overflow: auto;
`;

const StyledContent = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100%;
  min-width: 100%;
  position: relative;
`;

const StyledLoadingRows = styled.div`
  display: grid;
  grid-auto-rows: ${SCOPE_LIST_ROW_HEIGHT}px;
  overflow: hidden;
`;

const StyledEmpty = styled.div`
  flex: 1;
  left: 0;
  position: sticky;
`;

type ScopeListBodyProps = {
  isLoading: boolean;
  isEmpty: boolean;
  header: ReactNode;
  footer: ReactNode;
  isSelecting: boolean;
  canSelectAll: boolean;
  columns: ScopeListColumn[];
  rows: ScopeListRow[];
  data: ScopeListRow[];
  context: ScopeListCellContext;
  editedCell?: ScopeListCellClick;
  onEditDone: (cell: ScopeListCellClick) => void;
  onCellClick: (click: ScopeListCellClick) => void;
};

const firstRowInWindow = (scrollTop: number) =>
  Math.max(0, Math.floor(scrollTop / SCOPE_LIST_ROW_HEIGHT) - OVERSCAN_ROWS);

export const ScopeListBody = ({
  isLoading,
  isEmpty,
  header,
  footer,
  isSelecting,
  canSelectAll,
  columns,
  rows,
  data,
  context,
  onCellClick,
  editedCell,
  onEditDone,
}: ScopeListBodyProps) => {
  const { openRecordContextMenu } = useOpenRecordContextMenu();
  const [firstRowIndex, setFirstRowIndex] = useState(0);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const [shown, setShown] = useState({ data, rows });
  const { recordIndexId } = useRecordIndexContextOrThrow();
  const setRecordTableWidth = useSetAtomComponentState(
    recordTableWidthComponentState,
    recordIndexId,
  );
  const [viewport, setViewport] = useState<DOMRectReadOnly>();
  useLayoutEffect(() => {
    if (!scroller) return;
    const observer = new ResizeObserver(([entry]) => {
      setViewport(entry.contentRect);
      setRecordTableWidth(scroller.clientWidth + SCOPE_LIST_GUTTER_WIDTH);
    });
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [scroller, setRecordTableWidth]);

  const [restoreTop, setRestoreTop] = useState<number>();
  if (shown.data !== data || shown.rows !== rows) {
    const scrollTop = scroller?.scrollTop ?? 0;
    const index = Math.floor(scrollTop / SCOPE_LIST_ROW_HEIGHT);
    const anchor = shown.rows[index];

    if (shown.data !== data && isDefined(anchor)) {
      const next = rows.findIndex((row) => row.id === anchor.id);
      if (next >= 0 && next !== index) {
        const top = scrollTop + (next - index) * SCOPE_LIST_ROW_HEIGHT;
        setRestoreTop(top);
        setFirstRowIndex(firstRowInWindow(top));
      }
    }
    setShown({ data, rows });
  }

  useLayoutEffect(() => {
    if (!scroller || !isDefined(restoreTop)) return;
    scroller.scrollTop = restoreTop;
    setRestoreTop(undefined);
  }, [scroller, restoreTop]);

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    context.photos.forEach((images) => images.defer());
    const first = firstRowInWindow(event.currentTarget.scrollTop);
    flushSync(() => setFirstRowIndex(first));
  };

  const lastRowIndex =
    firstRowIndex +
    Math.ceil(
      (viewport?.height ?? window.innerHeight) / SCOPE_LIST_ROW_HEIGHT,
    ) +
    2 * OVERSCAN_ROWS;

  return (
    <StyledScrollContainer
      ref={setScroller}
      onScroll={handleScroll}
      onContextMenu={(event) => {
        const recordId = (event.target as Element).closest<HTMLElement>(
          '[data-scope-list-row]',
        )?.dataset.scopeListRow;

        if (isDefined(recordId)) {
          openRecordContextMenu({ event, recordId });
        }
      }}
    >
      {isDefined(scroller) && !editedCell && (
        <ScopeListCellTooltip scroller={scroller} />
      )}
      {isDefined(scroller) && (
        <ScopeListKeyboard
          canSelectAll={canSelectAll}
          scroller={scroller}
          firstRowIndex={firstRowIndex}
          rows={rows}
          columns={columns}
          isSelecting={isSelecting}
          editedCell={editedCell}
          onEditDone={onEditDone}
        />
      )}
      <StyledContent
        style={{
          userSelect: isSelecting ? 'none' : undefined,
          height:
            SCOPE_LIST_ROW_HEIGHT * (rows.length + 1) +
            (isDefined(footer) ? RECORD_TABLE_ROW_HEIGHT : 0),
          width: columns.reduce(
            (width, column) => width + column.width,
            SCOPE_LIST_TRAILING_CELL_WIDTH +
              (isSelecting ? RECORD_TABLE_COLUMN_CHECKBOX_WIDTH : 0),
          ),
        }}
      >
        {header}
        {isLoading && (
          <StyledLoadingRows
            aria-busy="true"
            style={{
              gridTemplateColumns: columns
                .map(({ width }) => `${width}px`)
                .join(' '),
            }}
          >
            {Array.from({ length: 10 * columns.length }, (_, index) => (
              <RecordTableCellLoading
                key={index}
                recordFieldIndex={index % columns.length}
              />
            ))}
          </StyledLoadingRows>
        )}
        {isEmpty && (
          <StyledEmpty style={{ width: viewport?.width }}>
            <RecordListEmptyState />
          </StyledEmpty>
        )}
        {rows.slice(firstRowIndex, lastRowIndex).map((row, offset) => (
          <ScopeListRecordRow
            key={row.id}
            row={row}
            isSelecting={isSelecting}
            columns={columns}
            top={(firstRowIndex + offset + 1) * SCOPE_LIST_ROW_HEIGHT}
            context={context}
            onCellClick={onCellClick}
          />
        ))}
        {!isEmpty && !isLoading && footer}
      </StyledContent>
    </StyledScrollContainer>
  );
};

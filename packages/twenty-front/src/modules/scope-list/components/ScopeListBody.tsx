import { styled } from '@linaria/react';
import { useEffectEvent, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { v4 } from 'uuid';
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

type ListPosition = { top: number; index: number; id: string };

type ScopeListBodyProps = {
  isLoading: boolean;
  isEmpty: boolean;
  isComplete: boolean;
  header: React.ReactNode;
  footer: React.ReactNode;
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
  isComplete,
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

  const { key } = useLocation();
  const [pending, setPending] = useState<ListPosition>();
  const positionAt = useEffectEvent((event: Event) => {
    const top = (event.currentTarget as HTMLElement).scrollTop;
    const id = (event.target as Element).closest<HTMLElement>(
      '[data-scope-list-row]',
    )?.dataset.scopeListRow;
    const index = id
      ? rows.findIndex((row) => row.id === id)
      : Math.floor(top / SCOPE_LIST_ROW_HEIGHT);
    if (isDefined(rows[index])) return { top, index, id: rows[index].id };
  });

  // Router keys can be "default" on multiple full page loads. Give each history entry its own position.
  useLayoutEffect(() => {
    if (!scroller) return;
    const entry = history.state?.scopeListEntry ?? v4();
    const storageKey = `scope-list-${entry}-${key}-${recordIndexId}`;
    try {
      if (!history.state?.scopeListEntry) {
        history.replaceState({ ...history.state, scopeListEntry: entry }, '');
      }
      // A fresh visit to the same URL can reuse the previous history entry.
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
      const [navigation] = performance.getEntriesByType(
        'navigation',
      ) as PerformanceNavigationTiming[];
      const back =
        navigation?.type === 'back_forward' ||
        saved?.page === performance.timeOrigin;
      setPending(back ? saved : undefined);
    } catch {
      return;
    }
    const url = window.location.href;
    let last: ListPosition | undefined;
    const track = (event: Event) => {
      if (window.location.href !== url) return;
      if (!last) setPending(undefined);
      last = positionAt(event);
    };
    const save = () => {
      if (!last) return;
      try {
        const value = { ...last, page: performance.timeOrigin };
        sessionStorage.setItem(storageKey, JSON.stringify(value));
      } catch {
        return;
      }
    };
    scroller.addEventListener('scroll', track);
    scroller.addEventListener('click', track, true);
    window.addEventListener('pagehide', save);
    return () => {
      save();
      scroller.removeEventListener('scroll', track);
      scroller.removeEventListener('click', track, true);
      window.removeEventListener('pagehide', save);
    };
  }, [key, recordIndexId, scroller]);

  useLayoutEffect(() => {
    if (!scroller || !pending) return;
    const index = rows.findIndex((row) => row.id === pending.id);
    const moved = index < 0 ? 0 : index - pending.index;
    const top = pending.top + moved * SCOPE_LIST_ROW_HEIGHT;
    const fits = top <= scroller.scrollHeight - scroller.clientHeight;
    if (!isComplete && (index < 0 || !fits)) return;

    scroller.scrollTop = top;
    setFirstRowIndex(firstRowInWindow(scroller.scrollTop));
    setPending(undefined);
  }, [isComplete, pending, rows, scroller]);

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

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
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

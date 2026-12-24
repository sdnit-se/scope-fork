import { useEffect, useEffectEvent, useRef } from 'react';
import { flushSync } from 'react-dom';
import { Key } from 'ts-key-enum';
import { isDefined } from 'twenty-shared/utils';

import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { useResetRecordSelection } from '@/object-record/record-selection/hooks/useResetRecordSelection';
import { useSelectAllRecords } from '@/object-record/record-selection/hooks/useSelectAllRecords';
import { useToggleRecordSelection } from '@/object-record/record-selection/hooks/useToggleRecordSelection';
import { useRecordTableMoveFocusedCell } from '@/object-record/record-table/hooks/useRecordTableMoveFocusedCell';
import { useRecordTableMoveFocusedRow } from '@/object-record/record-table/hooks/useRecordTableMoveFocusedRow';
import {
  ScopeListCellEditor,
  hasScopeListCellEditorOpened,
} from '@/scope-list/components/ScopeListCellEditor';
import {
  useScopeListFocus,
  type ScopeListWindow,
} from '@/scope-list/hooks/useScopeListFocus';
import { SCOPE_LIST_ROW_HEIGHT } from '@/scope-list/constants/ScopeListRowHeight';
import { isScopeListTargetVisible } from '@/scope-list/utils/isScopeListTargetVisible';
import { type ScopeListCellClick } from '@/scope-list/types/ScopeListCellClick';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';

type ScopeListKeyboardProps = ScopeListWindow & {
  canSelectAll: boolean;
  editedCell?: ScopeListCellClick;
  onEditDone: (cell: ScopeListCellClick) => void;
};

export const ScopeListKeyboard = (props: ScopeListKeyboardProps) => {
  const { columns, scroller, editedCell, onEditDone } = props;
  const { recordIndexId, objectNameSingular } = useRecordIndexContextOrThrow();
  const {
    focusId,
    cell,
    rowIndex,
    columnIndex,
    recordId,
    leave,
    focusRecordTableRow,
    focusRecordTableCell,
    restoreRecordTableRowFocusFromCellPosition,
  } = useScopeListFocus(props);
  const { moveFocusedRow } = useRecordTableMoveFocusedRow(recordIndexId);
  const { moveFocus } = useRecordTableMoveFocusedCell(
    recordIndexId,
    columns.length,
  );
  const { resetRecordSelection } = useResetRecordSelection();
  const { toggleRecordSelection } = useToggleRecordSelection();
  const { selectAllRecords } = useSelectAllRecords();
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const editedRow =
    editedCell && props.rows.find((row) => row.id === editedCell.recordId);

  const ownsTarget = (target: EventTarget | null) =>
    target === scroller ||
    target === document.body ||
    target === document.documentElement ||
    target === document;
  const options = {
    enableOnFormTags: false,
    enableOnContentEditable: false,
    ignoreEventWhen: (event: KeyboardEvent) =>
      isDefined(editedCell) ||
      !ownsTarget(event.target) ||
      !ownsTarget(document.activeElement),
  };

  const editorFocus = useRef<Element>(null);
  const active = isDefined(recordId) || isDefined(editedCell);
  const cancel = useEffectEvent(() => {
    if (editedCell) onEditDone(editedCell);
    leave();
  });
  const outside = useEffectEvent(
    (element: EventTarget | null) =>
      !ownsTarget(element) && element !== editorFocus.current,
  );
  const visible = useEffectEvent(() => {
    const target =
      editedCell?.element ??
      scroller.querySelector<HTMLElement>('[data-scope-focus]');
    return target && isScopeListTargetVisible(props, target);
  });
  useEffect(() => {
    if (active && !visible()) cancel();
  });

  useEffect(() => {
    if (!active) return;
    let clicking = false;
    let transferred = false;
    let reconcile: number | undefined;
    const pointerDown = (event: PointerEvent) => {
      if (event.target === scroller) return;
      if (editedCell && hasScopeListCellEditorOpened(editedCell))
        clicking = true;
      else cancel();
    };
    const pointerUp = () => {
      clicking = false;
      if (transferred) reconcile = window.setTimeout(cancel, 0);
    };
    const check = (event: Event) => {
      if (event.type === 'focusin') {
        transferred = outside(event.target);
        if (clicking) return;
      }
      if (
        transferred ||
        !visible() ||
        outside(event.target) ||
        outside(document.activeElement)
      ) {
        if (event.type === 'keydown') flushSync(cancel);
        else cancel();
      } else if (
        editedCell &&
        event instanceof KeyboardEvent &&
        (!hasScopeListCellEditorOpened(editedCell) ||
          (event.repeat && event.key === Key.Enter))
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.key === Key.Escape) flushSync(() => onEditDone(editedCell));
      }
    };
    const controller = new AbortController();
    const { signal } = controller;
    const capture = { signal, capture: true };
    scroller.addEventListener('scroll', check, { signal });
    document.addEventListener('focusin', check, { signal });
    document.addEventListener('keydown', check, capture);
    document.addEventListener('pointerdown', pointerDown, capture);
    document.addEventListener('pointerup', pointerUp, capture);
    document.addEventListener('pointercancel', pointerUp, capture);
    return () => {
      controller.abort();
      window.clearTimeout(reconcile);
    };
  }, [active, editedCell, onEditDone, scroller]);

  const handleKey = (event: KeyboardEvent) => {
    const { key, ctrlKey, metaKey, shiftKey } = event;
    if (event.repeat && !/^Arrow(Up|Down|Left|Right)$/.test(key)) return;
    if ((ctrlKey || metaKey) && key.toLowerCase() === 'a')
      return props.canSelectAll && selectAllRecords();
    if (key === Key.Escape) {
      if (cell) restoreRecordTableRowFocusFromCellPosition();
      else {
        leave();
        resetRecordSelection();
      }
      return;
    }
    if (
      key === Key.ArrowDown ||
      key === Key.ArrowUp ||
      (key === Key.Enter && shiftKey)
    ) {
      const direction = key === Key.ArrowDown ? 'down' : 'up';
      if (cell) moveFocus(direction);
      else if (isDefined(recordId)) moveFocusedRow(direction);
      else if (props.rows.length)
        focusRecordTableRow(
          Math.floor(scroller.scrollTop / SCOPE_LIST_ROW_HEIGHT),
        );
      return;
    }
    if (key === Key.ArrowLeft || key === Key.ArrowRight) {
      moveFocus(key === Key.ArrowLeft ? 'left' : 'right');
      return;
    }
    if (!isDefined(recordId)) return;
    const element = scroller.querySelector<HTMLElement>('[data-scope-focus]');
    if (!isDefined(element)) return;

    if (
      !cell &&
      !ctrlKey &&
      !metaKey &&
      !event.altKey &&
      key.toLowerCase() === 'x'
    )
      return toggleRecordSelection({ recordId, shouldSelectRange: shiftKey });
    if (key !== Key.Enter) return;

    if (ctrlKey || metaKey) {
      openRecordInSidePanel({
        objectNameSingular,
        recordId,
        isNewRecord: false,
      });
    } else if (!cell) {
      focusRecordTableCell({ row: rowIndex, column: 0 });
    } else {
      element.click();
    }
  };

  useHotkeysOnFocusedElement({
    keys: [
      Key.ArrowUp,
      Key.ArrowDown,
      Key.Escape,
      'ctrl+a',
      'meta+a',
      ...(!cell ? ['shift+enter'] : [Key.ArrowLeft, Key.ArrowRight]),
      ...(isDefined(recordId) ? [Key.Enter, 'ctrl+enter', 'meta+enter'] : []),
      ...(isDefined(recordId) && !cell ? ['x', 'shift+x'] : []),
    ],
    focusId,
    callback: handleKey,
    dependencies: [handleKey],
    options,
  });

  if (!editedCell || !editedRow) return null;
  return (
    // React focus events follow the editor through both its floating portal and nested pickers.
    <div
      style={{ display: 'contents' }}
      onFocusCapture={(event) => {
        editorFocus.current = event.target;
      }}
      onBlurCapture={() => {
        editorFocus.current = null;
      }}
    >
      <ScopeListCellEditor
        key={`${editedCell.recordId}:${editedCell.fieldMetadataItemId}`}
        cell={editedCell}
        row={editedRow}
        canOpen={() =>
          ownsTarget(document.activeElement) &&
          isScopeListTargetVisible(props, editedCell.element)
        }
        onDone={onEditDone}
        onMoveFocus={(direction) => {
          if (rowIndex < 0 || columnIndex < 0) return;
          if (cell?.row !== rowIndex || cell.column !== columnIndex) {
            focusRecordTableCell({ row: rowIndex, column: columnIndex });
          }
          moveFocus(direction);
        }}
      />
    </div>
  );
};

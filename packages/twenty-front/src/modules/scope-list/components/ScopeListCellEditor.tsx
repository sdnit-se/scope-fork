import { useAtomValue, useStore } from 'jotai';
import { useContext, useEffectEvent, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { isDefined, isPlainObject } from 'twenty-shared/utils';

import { getBasePathToShowPage } from '@/object-metadata/utils/getBasePathToShowPage';
import { useIsRecordReadOnly } from '@/object-record/read-only/hooks/useIsRecordReadOnly';
import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { useLazyFindOneRecord } from '@/object-record/hooks/useLazyFindOneRecord';
import { useRelevantRecordsGqlFields } from '@/object-record/record-field/hooks/useRelevantRecordsGqlFields';
import { useListenToObjectRecordOperationBrowserEvent } from '@/browser-event/hooks/useListenToObjectRecordOperationBrowserEvent';
import { useToggleEditOnlyInput } from '@/object-record/record-field/ui/hooks/useToggleEditOnlyInput';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { isFieldBoolean } from '@/object-record/record-field/ui/types/guards/isFieldBoolean';
import { isFieldMorphRelationManyToOne } from '@/object-record/record-field/ui/types/guards/isFieldMorphRelationManyToOne';
import { isFieldRelationManyToOne } from '@/object-record/record-field/ui/types/guards/isFieldRelationManyToOne';
import { useSingleRecordPickerSearch } from '@/object-record/record-picker/single-record-picker/hooks/useSingleRecordPickerSearch';
import { getSingleRecordPickerSelectableListId } from '@/object-record/record-picker/single-record-picker/utils/getSingleRecordPickerSelectableListId';
import { useSelectableList } from '@/ui/layout/selectable-list/hooks/useSelectableList';
import { isFieldInputOnly } from '@/object-record/record-field/ui/types/guards/isFieldInputOnly';
import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { useUpsertRecordsInStore } from '@/object-record/record-store/hooks/useUpsertRecordsInStore';
import { useRecordRestrictedFieldNames } from '@/object-record/record-store/hooks/useRecordRestrictedFieldNames';
import { RecordTableComponentInstance } from '@/object-record/record-table/components/RecordTableComponentInstance';
import { RecordTableContextProvider } from '@/object-record/record-table/components/RecordTableContextProvider';
import { TABLE_Z_INDEX } from '@/object-record/record-table/constants/TableZIndex';
import { RecordTableBodyContextValueProvider } from '@/object-record/record-table/contexts/RecordTableBodyContext';
import { RecordTableCellContext } from '@/object-record/record-table/contexts/RecordTableCellContext';
import { useRecordTableContextOrThrow } from '@/object-record/record-table/contexts/RecordTableContext';
import { RecordTableRowContextProvider } from '@/object-record/record-table/contexts/RecordTableRowContext';
import { RecordTableCellEditMode } from '@/object-record/record-table/record-table-cell/components/RecordTableCellEditMode';
import { RecordTableCellFieldContextWrapper } from '@/object-record/record-table/record-table-cell/components/RecordTableCellFieldContextWrapper';
import { RecordTableCellFieldInput } from '@/object-record/record-table/record-table-cell/components/RecordTableCellFieldInput';
import { RecordTableCellHoveredPortalContent } from '@/object-record/record-table/record-table-cell/components/RecordTableCellHoveredPortalContent';
import { RecordTableCellPortalRootContainer } from '@/object-record/record-table/record-table-cell/components/RecordTableCellPortalRootContainer';
import { useCloseRecordTableCell } from '@/object-record/record-table/record-table-cell/hooks/internal/useCloseRecordTableCell';
import { useOpenRecordTableCellFromCell } from '@/object-record/record-table/record-table-cell/hooks/useOpenRecordTableCellFromCell';
import { useOpenRecordTableCell } from '@/object-record/record-table/record-table-cell/hooks/useOpenRecordTableCell';
import { recordTableCellEditModePositionComponentState } from '@/object-record/record-table/states/recordTableCellEditModePositionComponentState';
import { recordTableRowIndexOfRecordComponentFamilySelector } from '@/object-record/record-table/states/selectors/recordTableRowIndexOfRecordComponentFamilySelector';
import { type MoveFocusDirection } from '@/object-record/record-table/types/MoveFocusDirection';

import { isDeeplyEqual } from '~/utils/isDeeplyEqual';
import { type ScopeListCellClick } from '@/scope-list/types/ScopeListCellClick';
import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';
import { useAtomComponentFamilySelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentFamilySelectorValue';
import { useAtomComponentStateCallbackState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateCallbackState';

type ScopeListCellEditorProps = {
  cell: ScopeListCellClick;
  row: ScopeListRow;
  canOpen: () => boolean;
  onMoveFocus: (direction: MoveFocusDirection) => void;
  onDone: (cell: ScopeListCellClick) => void;
};

type ScopeListCellEditModeProps = Pick<
  ScopeListCellEditorProps,
  'cell' | 'onDone'
>;

// StrictMode mounts twice, but a Boolean must toggle once.
const openedClicks = new WeakSet<ScopeListCellClick>();

export const hasScopeListCellEditorOpened = (cell: ScopeListCellClick) =>
  openedClicks.has(cell);

const ScopeListCellEditMode = ({
  cell,
  onDone,
}: ScopeListCellEditModeProps) => {
  const store = useStore();
  const { openTableCell } = useOpenRecordTableCellFromCell();
  const { fieldDefinition, isRecordFieldReadOnly } = useContext(FieldContext);
  const toggleEditOnlyInput = useToggleEditOnlyInput();
  const editPosition = useAtomComponentStateCallbackState(
    recordTableCellEditModePositionComponentState,
  );
  const position = useAtomValue(editPosition);
  const inputId = useAvailableComponentInstanceIdOrThrow(
    RecordFieldComponentInstanceContext,
  );
  const { closeTableCell } = useCloseRecordTableCell(inputId);
  const { resetSelectedItem } = useSelectableList(
    getSingleRecordPickerSelectableListId(inputId),
  );
  const { resetSearchFilter } = useSingleRecordPickerSearch(inputId);
  const closeOnUnmount = useEffectEvent(() => {
    if (
      isFieldRelationManyToOne(fieldDefinition) ||
      isFieldMorphRelationManyToOne(fieldDefinition)
    ) {
      resetSelectedItem();
      resetSearchFilter();
    }
    closeTableCell();
  });
  useLayoutEffect(() => {
    if (isDefined(position)) return () => closeOnUnmount();
  }, [position]);

  useLayoutEffect(() => {
    if (openedClicks.has(cell)) return;
    openedClicks.add(cell);

    if (!cell.element.isConnected) return onDone(cell);

    if (isFieldInputOnly(fieldDefinition)) {
      if (!isRecordFieldReadOnly && isFieldBoolean(fieldDefinition))
        toggleEditOnlyInput();
      return onDone(cell);
    }

    openTableCell();

    if (!isDefined(store.get(editPosition))) onDone(cell);
  }, [
    cell,
    fieldDefinition,
    isRecordFieldReadOnly,
    editPosition,
    store,
    toggleEditOnlyInput,
    openTableCell,
    onDone,
  ]);

  if (!isDefined(position)) {
    return null;
  }

  return createPortal(
    <>
      <RecordTableCellPortalRootContainer zIndex={TABLE_Z_INDEX.hoverPortal}>
        <RecordTableCellHoveredPortalContent />
      </RecordTableCellPortalRootContainer>
      <RecordTableCellPortalRootContainer zIndex={TABLE_Z_INDEX.cell.editMode}>
        <RecordTableCellEditMode>
          <RecordTableCellFieldInput />
        </RecordTableCellEditMode>
      </RecordTableCellPortalRootContainer>
    </>,
    cell.element,
  );
};

type ScopeListCellEditorContextsProps = Omit<
  ScopeListCellEditorProps,
  'row' | 'canOpen'
>;

const ScopeListCellEditorContexts = ({
  cell,
  onDone,
  onMoveFocus,
}: ScopeListCellEditorContextsProps) => {
  const { recordTableId, objectMetadataItem, visibleRecordFields } =
    useRecordTableContextOrThrow();
  const restrictedFieldNames = useRecordRestrictedFieldNames(cell.recordId);
  const isRecordReadOnly = useIsRecordReadOnly({
    recordId: cell.recordId,
    objectMetadataId: objectMetadataItem.id,
  });
  const { openTableCell } = useOpenRecordTableCell(recordTableId);

  const columnIndex = visibleRecordFields.findIndex(
    (field) => field.fieldMetadataItemId === cell.fieldMetadataItemId,
  );

  const recordField = visibleRecordFields[columnIndex];
  const rowIndex = useAtomComponentFamilySelectorValue(
    recordTableRowIndexOfRecordComponentFamilySelector,
    cell.recordId,
  );
  const invalid = !isDefined(rowIndex) || !isDefined(recordField);
  useLayoutEffect(() => {
    if (invalid) onDone(cell);
  }, [invalid, cell, onDone]);

  if (invalid) return null;

  return (
    <RecordTableBodyContextValueProvider
      value={{
        onOpenTableCell: openTableCell,
        onCloseTableCell: () => onDone(cell),
        onMoveFocus,
        onMoveHoverToCurrentCell: () => undefined,
        openRecordContextMenu: () => undefined,
      }}
    >
      <RecordTableRowContextProvider
        value={{
          recordId: cell.recordId,
          isSelected: false,
          restrictedFieldNames,
          pathToShowPage:
            getBasePathToShowPage({
              objectNameSingular: objectMetadataItem.nameSingular,
            }) + cell.recordId,
          objectNameSingular: objectMetadataItem.nameSingular,
          isRecordReadOnly,
        }}
      >
        <RecordTableCellContext.Provider value={{ recordField, columnIndex }}>
          <RecordTableCellFieldContextWrapper recordField={recordField}>
            <ScopeListCellEditMode cell={cell} onDone={onDone} />
          </RecordTableCellFieldContextWrapper>
        </RecordTableCellContext.Provider>
      </RecordTableRowContextProvider>
    </RecordTableBodyContextValueProvider>
  );
};

export const ScopeListCellEditor = ({
  canOpen,
  cell,
  row,
  onDone,
  onMoveFocus,
}: ScopeListCellEditorProps) => {
  const {
    recordIndexId,
    objectNameSingular,
    objectMetadataItem,
    viewBarInstanceId,
    fieldMetadataItemByFieldMetadataItemId: fields,
  } = useRecordIndexContextOrThrow();
  const field = fields[cell.fieldMetadataItemId]?.name;
  const value = row.cellByFieldName[field]?.value;
  const [previous, setPrevious] = useState(value);
  const [expected, setExpected] = useState<Record<string, unknown>>();

  useListenToObjectRecordOperationBrowserEvent({
    objectMetadataItemId: objectMetadataItem.id,
    onObjectRecordOperationBrowserEvent: ({ operation }) => {
      if (operation.type !== 'update-one') return;
      const { recordId, updatedFields, updatedRecord } =
        operation.result.updateInput;
      if (recordId === cell.recordId && !updatedRecord) {
        const change = updatedFields.find((update) => field in update);
        if (change) setExpected(change);
      }
    },
  });
  useLayoutEffect(() => {
    if (isDeeplyEqual(previous, value)) return;
    const fieldValue = expected?.[field];
    const matchesEditor =
      isPlainObject(value) && isPlainObject(fieldValue)
        ? Object.keys(value).every((key) =>
            isDeeplyEqual(value[key], fieldValue[key]),
          )
        : isDeeplyEqual(value, fieldValue);
    if (!expected || !matchesEditor) return onDone(cell);
    setPrevious(value);
    setExpected(undefined);
  }, [value, previous, expected, field, cell, onDone]);

  const recordGqlFields = useRelevantRecordsGqlFields({ objectMetadataItem });
  const { findOneRecord } = useLazyFindOneRecord({
    objectNameSingular,
    recordGqlFields,
    fetchPolicy: 'network-only',
  });
  const { upsertRecordsInStore } = useUpsertRecordsInStore();
  const [opened, setOpened] = useState<ScopeListCellClick>();
  const read = useEffectEvent(findOneRecord);
  const stillVisible = useEffectEvent(canOpen);

  useLayoutEffect(() => {
    let current = true;
    read({
      objectRecordId: cell.recordId,
      onCompleted: (record) => {
        if (!current) return;
        if (!stillVisible()) return onDone(cell);
        upsertRecordsInStore({ partialRecords: [record] });
        setExpected(record);
        setOpened(cell);
      },
    }).catch(() => {
      if (current) onDone(cell);
    });
    return () => {
      current = false;
    };
  }, [cell, onDone, upsertRecordsInStore]);

  if (opened !== cell) return null;
  return (
    <RecordTableComponentInstance recordTableId={recordIndexId}>
      <RecordTableContextProvider
        recordTableId={recordIndexId}
        viewBarId={viewBarInstanceId}
        objectNameSingular={objectNameSingular}
      >
        <ScopeListCellEditorContexts
          cell={cell}
          onDone={onDone}
          onMoveFocus={onMoveFocus}
        />
      </RecordTableContextProvider>
    </RecordTableComponentInstance>
  );
};

import {
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  FieldMetadataType,
  RelationType,
  ViewSortDirection,
} from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';
import { v4 } from 'uuid';

import { useOpenEmailInAppOrFallback } from '@/activities/emails/hooks/useOpenEmailInAppOrFallback';
import { useRecordTableFirstColumnWidthOverride } from '@/object-record/record-table/hooks/useRecordTableFirstColumnWidthOverride';
import { AuthContext } from '@/auth/contexts/AuthContext';
import { PreComputedChipGeneratorsContext } from '@/object-metadata/contexts/PreComputedChipGeneratorsContext';
import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { getImageIdentifierFieldMetadataItem } from '@/object-metadata/utils/getImageIdentifierFieldMetadataItem';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { visibleRecordFieldsComponentSelector } from '@/object-record/record-field/states/visibleRecordFieldsComponentSelector';
import { isFieldRichText } from '@/object-record/record-field/ui/types/guards/isFieldRichText';
import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { useOpenRecordFromIndexView } from '@/object-record/record-index/hooks/useOpenRecordFromIndexView';
import { currentRecordSortsComponentState } from '@/object-record/record-sort/states/currentRecordSortsComponentState';
import { isRecordTableSelectingComponentSelector } from '@/object-record/record-table/states/selectors/isRecordTableSelectingComponentSelector';
import { ScopeListSelectionEffect } from '@/scope-list/components/ScopeListSelectionEffect';
import { ScopeListFooter } from '@/scope-list/components/ScopeListFooter';
import { ScopeListHeader } from '@/scope-list/components/ScopeListHeader';
import { ScopeListBody } from '@/scope-list/components/ScopeListBody';
import { hasScopeListCellEditorOpened } from '@/scope-list/components/ScopeListCellEditor';
import { type ScopeListCellClick } from '@/scope-list/types/ScopeListCellClick';
import { SCOPE_LIST_COLUMN_MIN_WIDTH } from '@/scope-list/constants/ScopeListColumnMinWidth';
import { useScopeListFilters } from '@/scope-list/hooks/useScopeListFilters';
import { type ScopeListCellContext } from '@/scope-list/types/ScopeListCellContext';
import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';
import { useScopeListPhotos } from '@/scope-list/hooks/useScopeListPhotos';
import { useScopeListRowCount } from '@/scope-list/hooks/useScopeListRowCount';
import { useScopeListRows } from '@/scope-list/hooks/useScopeListRows';
import { useScopeListSearch } from '@/scope-list/hooks/useScopeListSearch';
import { arrangeScopeListRows } from '@/scope-list/utils/arrangeScopeListRows';
import { useAtomComponentSelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentSelectorValue';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { useUserTimezone } from '@/ui/input/components/internal/date/hooks/useUserTimezone';
import { useAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentState';
import { useGetCurrentViewOnly } from '@/views/hooks/useGetCurrentViewOnly';
import { AggregateOperations } from '~/generated-metadata/graphql';
import { type Filter } from '~/generated/scope';

const StyledSearchStatus = styled.div`
  color: ${themeCssVariables.font.color.tertiary};
  padding: ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[5]};
`;

const NO_FILTERS: Filter[] = [];
const NO_ROWS: ScopeListRow[] = [];

type ScopeListProps = {
  table: ReactNode;
};

export const ScopeList = ({ table }: ScopeListProps) => {
  const { objectMetadataItem, recordIndexId, indexIdentifierUrl } =
    useRecordIndexContextOrThrow();
  const isSelecting = useAtomComponentSelectorValue(
    isRecordTableSelectingComponentSelector,
    recordIndexId,
  );
  const visibleRecordFields = useAtomComponentSelectorValue(
    visibleRecordFieldsComponentSelector,
  );
  const { currentView } = useGetCurrentViewOnly();
  const [currentRecordSorts, setCurrentRecordSorts] = useAtomComponentState(
    currentRecordSortsComponentState,
  );
  const { openRecordFromIndexView } = useOpenRecordFromIndexView();

  const mobileWidth = useRecordTableFirstColumnWidthOverride(recordIndexId);
  const [resize, setResize] = useState<{ id: string; width: number }>();
  const columns = useMemo(
    () =>
      [...visibleRecordFields]
        .sort((fieldA, fieldB) => fieldA.position - fieldB.position)
        .flatMap((recordField, index) => {
          const fieldMetadataItem = objectMetadataItem.fields.find(
            (field) => field.id === recordField.fieldMetadataItemId,
          );

          return isDefined(fieldMetadataItem)
            ? [
                {
                  fieldMetadataItem,
                  hasSum:
                    recordField.aggregateOperation ===
                      AggregateOperations.SUM &&
                    (fieldMetadataItem.type === FieldMetadataType.NUMBER ||
                      fieldMetadataItem.type === FieldMetadataType.CURRENCY),
                  width: Math.min(
                    index === 0 ? (mobileWidth ?? Infinity) : Infinity,
                    resize?.id === fieldMetadataItem.id
                      ? resize.width
                      : Math.max(recordField.size, SCOPE_LIST_COLUMN_MIN_WIDTH),
                  ),
                },
              ]
            : [];
        }),
    [visibleRecordFields, objectMetadataItem.fields, mobileWidth, resize],
  );

  const sortedField = objectMetadataItem.fields.find(
    (field) => field.id === currentRecordSorts[0]?.fieldMetadataId,
  );

  const imageField = getImageIdentifierFieldMetadataItem(objectMetadataItem);
  const scopeListFilters = useScopeListFilters();

  const rowsState = useScopeListRows({
    objectMetadataItem,
    filters: scopeListFilters ?? NO_FILTERS,
    fieldMetadataItems: columns.map((column) => column.fieldMetadataItem),
    extraFields: [sortedField, imageField].filter(isDefined),
    isSorted: isDefined(sortedField),
  });

  const { objectMetadataItems } = useObjectMetadataItems();
  const photos = useScopeListPhotos(objectMetadataItems);
  const { currentWorkspaceMembers, currentWorkspaceDeletedMembers } =
    useContext(AuthContext);
  const { identifierChipGeneratorPerObject } = useContext(
    PreComputedChipGeneratorsContext,
  );
  const { isSystemTimezone } = useUserTimezone();
  const theme = useTheme();
  const { openEmail } = useOpenEmailInAppOrFallback();
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const [editedCell, setEditedCell] = useState<ScopeListCellClick>();

  const cancelPendingEdit = useCallback(
    () =>
      setEditedCell((current) =>
        isDefined(current) && !hasScopeListCellEditorOpened(current)
          ? undefined
          : current,
      ),
    [],
  );

  const cellContext = useMemo<ScopeListCellContext>(
    () => ({
      objectMetadataItem,
      objectMetadataItems,
      photos,
      workspaceMemberById: new Map(
        [
          ...(currentWorkspaceDeletedMembers ?? []),
          ...(currentWorkspaceMembers ?? []),
        ].map((member) => [member.id, member as ObjectRecord]),
      ),
      indexIdentifierUrl,
      identifierChipGeneratorPerObject,
      isTimeZoneShown: !isSystemTimezone,
      theme,
      openEmail,
      openRelatedRecord: (objectNameSingular, recordId) => {
        cancelPendingEdit();
        openRecordInSidePanel({ recordId, objectNameSingular });
      },
    }),
    [
      objectMetadataItem,
      objectMetadataItems,
      photos,
      currentWorkspaceMembers,
      currentWorkspaceDeletedMembers,
      indexIdentifierUrl,
      identifierChipGeneratorPerObject,
      isSystemTimezone,
      theme,
      cancelPendingEdit,
      openEmail,
      openRecordInSidePanel,
    ],
  );
  const isDescending =
    currentRecordSorts[0]?.direction === ViewSortDirection.DESC;

  const { search, matches, complete, failed } = useScopeListSearch(rowsState);

  const shownRows = useMemo(
    () =>
      rowsState.status === 'loaded' &&
      (rowsState.isComplete || !isDefined(sortedField))
        ? arrangeScopeListRows({
            rows: rowsState.rows,
            search,
            matches,
            sort: isDefined(sortedField)
              ? { fieldName: sortedField.name, isDescending }
              : undefined,
          })
        : [],
    [rowsState, search, matches, sortedField, isDescending],
  );

  const handleCellClick = useCallback(
    (click: ScopeListCellClick) => {
      if (click.isOnChip) {
        if (click.columnIndex === 0) {
          cancelPendingEdit();
          openRecordFromIndexView({ recordId: click.recordId });
        }
        return;
      }

      const field = columns[click.columnIndex].fieldMetadataItem;
      if (
        isFieldRichText(field) ||
        field.relation?.type === RelationType.ONE_TO_MANY ||
        field.morphRelations?.[0]?.type === RelationType.ONE_TO_MANY
      ) {
        cellContext.openRelatedRecord(
          objectMetadataItem.nameSingular,
          click.recordId,
        );
        return;
      }
      setEditedCell(click);
    },
    [
      columns,
      objectMetadataItem.nameSingular,
      cancelPendingEdit,
      openRecordFromIndexView,
      cellContext,
    ],
  );
  const handleEditDone = useCallback(
    (done: ScopeListCellClick) =>
      setEditedCell((current) => (current === done ? undefined : current)),
    [],
  );

  const handleSort = (fieldMetadataItem: FieldMetadataItem) =>
    setCurrentRecordSorts([
      {
        id:
          currentView?.viewSorts?.find(
            (sort) => sort.fieldMetadataId === fieldMetadataItem.id,
          )?.id ??
          (sortedField?.id === fieldMetadataItem.id
            ? currentRecordSorts[0].id
            : v4()),
        fieldMetadataId: fieldMetadataItem.id,
        direction:
          sortedField?.id === fieldMetadataItem.id && !isDescending
            ? ViewSortDirection.DESC
            : ViewSortDirection.ASC,
      },
    ]);

  useScopeListRowCount(rowsState, shownRows.length);

  const isComplete =
    rowsState.status === 'loaded' && rowsState.isComplete && complete;
  if (rowsState.status === 'failed') {
    return table;
  }

  const canSelectAll = isComplete && shownRows.length > 0;

  return (
    <>
      <ScopeListSelectionEffect rows={shownRows} />
      {failed && (
        <StyledSearchStatus role="status">
          {t({ id: 'Search incomplete', message: 'Search incomplete' })}
        </StyledSearchStatus>
      )}
      <ScopeListBody
        isLoading={!search && !isComplete && shownRows.length === 0}
        isEmpty={!search && isComplete && shownRows.length === 0}
        isComplete={isComplete}
        canSelectAll={canSelectAll}
        isSelecting={isSelecting}
        footer={
          columns.some((column) => column.hasSum) ? (
            <ScopeListFooter
              columns={columns}
              rows={isComplete ? shownRows : undefined}
              isSelecting={isSelecting}
            />
          ) : null
        }
        header={
          <>
            <ScopeListHeader
              isSelecting={isSelecting}
              canSelectAll={canSelectAll}
              columns={columns}
              sortedFieldName={sortedField?.name}
              isDescending={isDescending}
              onSort={handleSort}
              onResize={setResize}
            />
            {search && shownRows.length === 0 && !failed && (
              <StyledSearchStatus role="status">
                {isComplete ? t`No results` : t`Loading records`}
              </StyledSearchStatus>
            )}
          </>
        }
        columns={columns}
        rows={shownRows}
        data={rowsState.status === 'loaded' ? rowsState.rows : NO_ROWS}
        context={cellContext}
        onCellClick={handleCellClick}
        editedCell={editedCell}
        onEditDone={handleEditDone}
      />
    </>
  );
};

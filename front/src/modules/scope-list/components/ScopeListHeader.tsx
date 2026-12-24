import { useLingui } from '@lingui/react';
import { useState } from 'react';
import { getLocaleTextDirection } from 'twenty-shared/translations';
import { useIsMobile } from 'twenty-ui/utilities';
import { RecordColumnResizeHandle } from '@/object-record/record-index/components/RecordColumnResizeHandle';
import { getRecordColumnResizeOffset } from '@/object-record/record-index/utils/getRecordColumnResizeOffset';
import { useUpdateRecordField } from '@/object-record/record-field/hooks/useUpdateRecordField';
import { useSaveRecordFields } from '@/views/hooks/useSaveRecordFields';
import { getUiZoom } from '@/ui/theme/utils/getUiZoom';
import { SCOPE_LIST_COLUMN_MIN_WIDTH } from '@/scope-list/constants/ScopeListColumnMinWidth';
import { styled } from '@linaria/react';
import { IconArrowDown, IconArrowUp, useIcons } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { RECORD_TABLE_COLUMN_CHECKBOX_WIDTH } from '@/object-record/record-table/constants/RecordTableColumnCheckboxWidth';
import { ScopeListHeaderCheckbox } from '@/scope-list/components/ScopeListCheckbox';
import { SCOPE_LIST_ROW_HEIGHT } from '@/scope-list/constants/ScopeListRowHeight';
import { SCOPE_LIST_TRAILING_CELL_WIDTH } from '@/scope-list/constants/ScopeListTrailingCellWidth';
import { type ScopeListColumn } from '@/scope-list/types/ScopeListColumn';

const StyledHeader = styled.div`
  align-items: flex-start;
  background: ${themeCssVariables.background.primary};
  display: flex;
  height: ${SCOPE_LIST_ROW_HEIGHT}px;
  position: sticky;
  top: 0;
  z-index: 2;
`;

const StyledHeaderCell = styled.div`
  align-items: center;
  background: ${themeCssVariables.background.primary};
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  border-right: 1px solid ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.tertiary};
  cursor: pointer;
  display: flex;
  flex-shrink: 0;
  font-weight: ${themeCssVariables.font.weight.medium};
  gap: ${themeCssVariables.spacing[1]};
  height: ${SCOPE_LIST_ROW_HEIGHT - 1}px;
  /* The table centres its header in 32 px above the border; 1 px on top does the same in 31, where Chrome would
     otherwise draw the label half a pixel high */
  padding: 1px ${themeCssVariables.spacing[2]} 0;
  position: relative;
  user-select: none;
  /* The table's header cells are drag handles with will-change: transform, so Chrome draws their labels on a layer
     of their own, in grey antialiasing where a screen would otherwise get subpixel colour; so does the list */
  will-change: transform;

  &:hover {
    background: ${themeCssVariables.background.transparent.light};
  }
`;

const StyledTrailingHeaderCell = styled.div`
  background: ${themeCssVariables.background.primary};
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  flex-grow: 1;
  flex-shrink: 0;
  height: ${SCOPE_LIST_ROW_HEIGHT - 1}px;
  width: ${SCOPE_LIST_TRAILING_CELL_WIDTH}px;
`;

const StyledFirstHeaderCell = styled(StyledHeaderCell)`
  left: 0;

  &:not(:first-child) {
    left: ${RECORD_TABLE_COLUMN_CHECKBOX_WIDTH}px;
  }

  position: sticky;
  will-change: auto;
  z-index: 1;
`;

const StyledLabel = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

type ScopeListHeaderProps = {
  columns: ScopeListColumn[];
  isSelecting: boolean;
  canSelectAll: boolean;
  sortedFieldName: string | undefined;
  isDescending: boolean;
  onResize: (preview?: { id: string; width: number }) => void;
  onSort: (fieldMetadataItem: FieldMetadataItem) => void;
};

export const ScopeListHeader = ({
  columns,
  isSelecting,
  canSelectAll,
  sortedFieldName,
  isDescending,
  onSort,
  onResize,
}: ScopeListHeaderProps) => {
  const { getIcon } = useIcons();
  const isMobile = useIsMobile();
  const { i18n } = useLingui();
  const { updateRecordField } = useUpdateRecordField();
  const { saveRecordFields } = useSaveRecordFields();
  const [drag, setDrag] = useState<{
    id: string;
    width: number;
    x: number;
    zoom: number;
    pointerId: number;
  }>();
  const resizedWidth = (x: number) => {
    if (!drag) return;
    const offset = getRecordColumnResizeOffset({
      pointerDeltaX: x - drag.x,
      textDirection: getLocaleTextDirection(i18n.locale),
      uiZoom: drag.zoom,
    });
    return Math.max(
      SCOPE_LIST_COLUMN_MIN_WIDTH,
      Math.round(drag.width + offset),
    );
  };

  return (
    <StyledHeader
      data-scope-list-header=""
      onPointerMove={(event) => {
        if (drag?.pointerId !== event.pointerId) return;
        const width = resizedWidth(event.clientX);
        if (width !== undefined) onResize({ id: drag.id, width });
      }}
      onPointerUp={(event) => {
        if (drag?.pointerId !== event.pointerId) return;
        const size = resizedWidth(event.clientX);
        if (size !== undefined && size !== drag.width) {
          saveRecordFields([updateRecordField(drag.id, { size })]);
        }
      }}
      onLostPointerCapture={() => {
        setDrag(undefined);
        onResize();
      }}
    >
      {isSelecting && <ScopeListHeaderCheckbox disabled={!canSelectAll} />}
      {columns.map(({ fieldMetadataItem, width }, index) => {
        const Cell = index === 0 ? StyledFirstHeaderCell : StyledHeaderCell;
        const FieldIcon = getIcon(fieldMetadataItem.icon);
        const SortIcon = isDescending ? IconArrowDown : IconArrowUp;

        return (
          <Cell
            key={fieldMetadataItem.id}
            style={{ width }}
            onClick={(event) => {
              if (!(event.target as Element).closest('[role="separator"]'))
                onSort(fieldMetadataItem);
            }}
          >
            <FieldIcon size={16} />
            <StyledLabel>{fieldMetadataItem.label}</StyledLabel>
            {fieldMetadataItem.name === sortedFieldName && (
              <SortIcon size={14} />
            )}
            {!isMobile && (
              <RecordColumnResizeHandle
                position="end"
                isResizing={drag?.id === fieldMetadataItem.id}
                onPointerDown={(event) => {
                  if (event.button !== 0 || !event.isPrimary) return;
                  event.preventDefault();
                  event.stopPropagation();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setDrag({
                    id: fieldMetadataItem.id,
                    width,
                    x: event.clientX,
                    zoom: getUiZoom(),
                    pointerId: event.pointerId,
                  });
                }}
              />
            )}
          </Cell>
        );
      })}
      <StyledTrailingHeaderCell />
    </StyledHeader>
  );
};

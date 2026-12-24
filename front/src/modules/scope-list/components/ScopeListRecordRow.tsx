import { css } from '@linaria/core';
import { memo, useMemo } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';

import { RECORD_TABLE_COLUMN_CHECKBOX_WIDTH } from '@/object-record/record-table/constants/RecordTableColumnCheckboxWidth';
import { ScopeListRowCheckbox } from '@/scope-list/components/ScopeListCheckbox';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { ScopeListCellContent } from '@/scope-list/components/ScopeListCellContent';
import { SCOPE_LIST_ROW_HEIGHT } from '@/scope-list/constants/ScopeListRowHeight';
import { SCOPE_LIST_TRAILING_CELL_WIDTH } from '@/scope-list/constants/ScopeListTrailingCellWidth';
import { type ScopeListCellClick } from '@/scope-list/types/ScopeListCellClick';
import { type ScopeListCellContext } from '@/scope-list/types/ScopeListCellContext';
import { type ScopeListColumn } from '@/scope-list/types/ScopeListColumn';
import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';

const rowClassName = css`
  contain: strict;
  cursor: pointer;
  display: flex;
  height: ${SCOPE_LIST_ROW_HEIGHT}px;
  left: 0;
  position: absolute;
  width: 100%;

  &:hover > * {
    background: ${themeCssVariables.background.transparent.lighter};
  }

  &[data-scope-focus] > * {
    background: ${themeCssVariables.accent.quaternary};
    border-color: ${themeCssVariables.border.color.medium};
  }

  &:has(> [data-selected]) > * {
    background: ${themeCssVariables.accent.quaternary};
  }
`;

const cellClassName = css`
  align-items: center;
  background: ${themeCssVariables.background.primary};
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  border-right: 1px solid ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  flex-shrink: 0;
  height: ${SCOPE_LIST_ROW_HEIGHT}px;
  overflow: hidden;
  padding-left: ${themeCssVariables.spacing[2]};
  position: relative;
  white-space: nowrap;

  &[data-scope-focus]::after {
    border-radius: ${themeCssVariables.border.radius.sm};
    content: '';
    inset: 0;
    outline: 1px solid ${themeCssVariables.color.blue8};
    outline-offset: -1px;
    pointer-events: none;
    position: absolute;
    transform: translateZ(0);
  }
`;

// Chromium clips circular photos on a composited layer in the table's frozen column.
const firstCellClassName = `${cellClassName} ${css`
  left: 0;
  &:not(:first-child) {
    left: ${RECORD_TABLE_COLUMN_CHECKBOX_WIDTH}px;
  }

  position: sticky;
  z-index: 1;

  [data-scope-list-match] > & > [data-clickable] {
    min-width: 0;
  }

  & [data-scope-photo] {
    transform: translateZ(0);
  }
`}`;

const trailingCellClassName = `${cellClassName} ${css`
  border-right: none;
  flex-grow: 1;
  padding-left: 0;
  width: ${SCOPE_LIST_TRAILING_CELL_WIDTH}px;
`}`;

const matchClassName = css`
  color: ${themeCssVariables.font.color.tertiary};
  cursor: help;
  flex-shrink: 0;
  font-size: ${themeCssVariables.font.size.sm};
  margin: 0 ${themeCssVariables.spacing[2]} 0 auto;
  max-width: 45%;
  overflow: hidden;
  padding-left: ${themeCssVariables.spacing[1]};
  text-overflow: ellipsis;
`;

type ScopeListRecordRowProps = {
  row: ScopeListRow;
  isSelecting: boolean;
  columns: ScopeListColumn[];
  top: number;
  context: ScopeListCellContext;
  onCellClick: (click: ScopeListCellClick) => void;
};

export const ScopeListRecordRow = memo(
  ({
    row,
    columns,
    top,
    context,
    onCellClick,
    isSelecting,
  }: ScopeListRecordRowProps) => {
    const record = useMemo(
      () =>
        ({
          id: row.id,
          ...Object.fromEntries(
            Object.entries(row.cellByFieldName).map(([fieldName, cell]) => [
              fieldName,
              cell?.value,
            ]),
          ),
        }) as ObjectRecord,
      [row],
    );

    return (
      <div
        className={rowClassName}
        style={{ top }}
        onClick={(event) => {
          const cells = Array.from(event.currentTarget.children).slice(
            isSelecting ? 1 : 0,
          );
          const element = cells.find((cell) =>
            cell.contains(event.target as Node),
          ) as HTMLElement | undefined;
          const columnIndex = isDefined(element) ? cells.indexOf(element) : -1;
          const column = columns[columnIndex];

          if (isDefined(element) && isDefined(column)) {
            onCellClick({
              recordId: row.id,
              columnIndex,
              fieldMetadataItemId: column.fieldMetadataItem.id,
              element,
              isOnChip:
                (event.target as HTMLElement).closest('[data-clickable]') !==
                null,
            });
          }
        }}
        data-scope-list-row={row.id}
        data-scope-list-match={row.match?.label}
      >
        {isSelecting && <ScopeListRowCheckbox recordId={row.id} />}
        {columns.map((column, index) => {
          const cell = row.cellByFieldName[column.fieldMetadataItem.name];

          return (
            <div
              key={column.fieldMetadataItem.id}
              className={index === 0 ? firstCellClassName : cellClassName}
              style={{ width: column.width }}
            >
              {isDefined(cell) && (
                <ScopeListCellContent
                  record={record}
                  cell={cell}
                  fieldMetadataItem={column.fieldMetadataItem}
                  width={column.width}
                  isLabelIdentifier={
                    column.fieldMetadataItem.id ===
                    context.objectMetadataItem.labelIdentifierFieldMetadataId
                  }
                  context={context}
                />
              )}
              {index === 0 && isDefined(row.match) && (
                <Tooltip content={row.match.snippet}>
                  <span
                    className={matchClassName}
                    onClick={(event) => event.stopPropagation()}
                  >
                    {row.match.label}
                  </span>
                </Tooltip>
              )}
            </div>
          );
        })}
        <div className={trailingCellClassName} />
      </div>
    );
  },
);

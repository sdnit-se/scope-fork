import { styled } from '@linaria/react';
import { memo, useContext } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { themeCssVariables } from 'twenty-ui/theme';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { dateLocaleState } from '@/localization/states/dateLocaleState';
import { getAggregateLabelWithFieldName } from '@/object-record/record-aggregate/utils/getAggregateLabelWithFieldName';
import { transformAggregateRawValueIntoAggregateDisplayValue } from '@/object-record/record-aggregate/utils/transformAggregateRawValueIntoAggregateDisplayValue';
import { AggregateOperations } from '@/object-record/record-table/constants/AggregateOperations';
import { RECORD_TABLE_COLUMN_CHECKBOX_WIDTH } from '@/object-record/record-table/constants/RecordTableColumnCheckboxWidth';
import { RECORD_TABLE_ROW_HEIGHT } from '@/object-record/record-table/constants/RecordTableRowHeight';
import { type ScopeListColumn } from '@/scope-list/types/ScopeListColumn';
import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';
import { sumScopeListColumn } from '@/scope-list/utils/sumScopeListColumn';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { UserContext } from '@/users/contexts/UserContext';

const StyledFooter = styled.div`
  background: ${themeCssVariables.background.primary};
  bottom: 0;
  display: flex;
  height: ${RECORD_TABLE_ROW_HEIGHT}px;
  margin-top: auto;
  position: sticky;
  z-index: 2;

  > div {
    align-items: center;
    background: inherit;
    box-sizing: border-box;
    color: ${themeCssVariables.font.color.tertiary};
    display: flex;
    font-weight: ${themeCssVariables.font.weight.medium};
    gap: ${themeCssVariables.spacing[1]};
    overflow: hidden;
    padding: 0 ${themeCssVariables.spacing[2]};
    white-space: nowrap;
  }

  > div:first-child {
    left: 0;
    position: sticky;
    z-index: 1;
  }

  > div > span {
    color: ${themeCssVariables.font.color.primary};
    flex-shrink: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

type ScopeListFooterProps = {
  columns: ScopeListColumn[];
  rows?: ScopeListRow[];
  isSelecting: boolean;
};

export const ScopeListFooter = memo(
  ({ columns, rows, isSelecting }: ScopeListFooterProps) => {
    const { numberFormat } = useNumberFormat();
    const { dateFormat, timeFormat, timeZone } = useContext(UserContext);
    const { localeCatalog } = useAtomStateValue(dateLocaleState);

    return (
      <StyledFooter data-scope-list-footer="">
        {columns.map(({ fieldMetadataItem, width, hasSum }, index) => {
          const aggregate = {
            aggregateFieldMetadataItem: fieldMetadataItem,
            aggregateOperation: AggregateOperations.SUM,
          };
          const value =
            hasSum && isDefined(rows)
              ? transformAggregateRawValueIntoAggregateDisplayValue({
                  ...aggregate,
                  aggregateRawValue: sumScopeListColumn(
                    rows,
                    fieldMetadataItem,
                  ),
                  numberFormat,
                  dateFormat,
                  timeFormat,
                  timeZone,
                  localeCatalog,
                })
              : undefined;
          const gutter =
            isSelecting && index === 0 ? RECORD_TABLE_COLUMN_CHECKBOX_WIDTH : 0;

          return (
            <div key={fieldMetadataItem.id} style={{ width: width + gutter }}>
              {isDefined(value) && (
                <>
                  <OverflowingTextWithTooltip
                    text={getAggregateLabelWithFieldName(aggregate)}
                  />
                  <span title={value}>{value}</span>
                </>
              )}
            </div>
          );
        })}
      </StyledFooter>
    );
  },
);

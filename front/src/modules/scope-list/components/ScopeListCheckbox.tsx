import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { Checkbox } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { useResetRecordSelection } from '@/object-record/record-selection/hooks/useResetRecordSelection';
import { useSelectAllRecords } from '@/object-record/record-selection/hooks/useSelectAllRecords';
import { useToggleRecordSelection } from '@/object-record/record-selection/hooks/useToggleRecordSelection';
import { isRecordSelectedComponentFamilyState } from '@/object-record/record-selection/states/isRecordSelectedComponentFamilyState';
import { allRecordsSelectedStatusComponentSelector } from '@/object-record/record-selection/states/selectors/allRecordsSelectedStatusComponentSelector';
import { RECORD_TABLE_COLUMN_CHECKBOX_WIDTH } from '@/object-record/record-table/constants/RecordTableColumnCheckboxWidth';
import { SCOPE_LIST_ROW_HEIGHT } from '@/scope-list/constants/ScopeListRowHeight';
import { useAtomComponentFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentFamilyStateValue';
import { useAtomComponentSelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentSelectorValue';

const StyledCheckboxCell = styled.div`
  align-items: center;
  background: ${themeCssVariables.background.primary};
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  cursor: pointer;
  display: flex;
  flex: 0 0 ${RECORD_TABLE_COLUMN_CHECKBOX_WIDTH}px;
  height: ${SCOPE_LIST_ROW_HEIGHT}px;
  justify-content: center;
  left: 0;
  padding-right: ${themeCssVariables.spacing[1]};
  position: sticky;
  z-index: 1;
`;

export const ScopeListHeaderCheckbox = ({
  disabled,
}: {
  disabled: boolean;
}) => {
  const status = useAtomComponentSelectorValue(
    allRecordsSelectedStatusComponentSelector,
  );
  const { selectAllRecords } = useSelectAllRecords();
  const { resetRecordSelection } = useResetRecordSelection();
  const checked = status !== 'none';

  return (
    <StyledCheckboxCell>
      <Checkbox
        hoverable
        checked={checked}
        indeterminate={status === 'some'}
        disabled={disabled && !checked}
        onCheckedChange={checked ? resetRecordSelection : selectAllRecords}
        aria-label={t`Select all rows`}
      />
    </StyledCheckboxCell>
  );
};

export const ScopeListRowCheckbox = ({ recordId }: { recordId: string }) => {
  const isRecordSelected = useAtomComponentFamilyStateValue(
    isRecordSelectedComponentFamilyState,
    recordId,
  );
  const { toggleRecordSelection } = useToggleRecordSelection();

  return (
    <StyledCheckboxCell
      data-selected={isRecordSelected || undefined}
      onClick={(event) => {
        event.stopPropagation();
        toggleRecordSelection({ recordId, shouldSelectRange: event.shiftKey });
      }}
    >
      <Checkbox
        hoverable
        checked={isRecordSelected}
        aria-label={t`Select row`}
      />
    </StyledCheckboxCell>
  );
};

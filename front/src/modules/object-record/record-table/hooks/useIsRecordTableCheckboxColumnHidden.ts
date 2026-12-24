import { isRecordTableSelectingComponentSelector } from '@/object-record/record-table/states/selectors/isRecordTableSelectingComponentSelector';
import { RecordTableComponentInstanceContext } from '@/object-record/record-table/states/context/RecordTableComponentInstanceContext';
import { isRecordTableCheckboxColumnHiddenComponentState } from '@/object-record/record-table/states/isRecordTableCheckboxColumnHiddenComponentState';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';
import { useAtomComponentSelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentSelectorValue';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { useIsMobile } from 'twenty-ui/utilities';

export const useIsRecordTableCheckboxColumnHidden = (instanceId?: string) => {
  const recordTableId = useAvailableComponentInstanceIdOrThrow(
    RecordTableComponentInstanceContext,
    instanceId,
  );

  const isMobile = useIsMobile();

  const isRecordTableCheckboxColumnHidden = useAtomComponentStateValue(
    isRecordTableCheckboxColumnHiddenComponentState,
    recordTableId,
  );

  const isSelecting = useAtomComponentSelectorValue(
    isRecordTableSelectingComponentSelector,
    recordTableId,
  );

  return isRecordTableCheckboxColumnHidden || isMobile || !isSelecting;
};

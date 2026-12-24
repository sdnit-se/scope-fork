import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { useResetRecordSelection } from '@/object-record/record-selection/hooks/useResetRecordSelection';
import { isRecordTableSelectingComponentSelector } from '@/object-record/record-table/states/selectors/isRecordTableSelectingComponentSelector';
import { isRecordTableSelectModeComponentState } from '@/object-record/record-table/states/isRecordTableSelectModeComponentState';
import { useAtomComponentSelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentSelectorValue';
import { useSetAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useSetAtomComponentState';
import { Trans } from '@lingui/react/macro';
import { LightButton } from 'twenty-ui/components/input';
import { useIsMobile } from 'twenty-ui/utilities';

export const RecordIndexSelectButton = () => {
  const { recordIndexId } = useRecordIndexContextOrThrow();

  const isMobile = useIsMobile();

  const setIsRecordTableSelectMode = useSetAtomComponentState(
    isRecordTableSelectModeComponentState,
    recordIndexId,
  );

  const isSelecting = useAtomComponentSelectorValue(
    isRecordTableSelectingComponentSelector,
    recordIndexId,
  );

  const { resetRecordSelection } = useResetRecordSelection(recordIndexId);

  if (isMobile) {
    return null;
  }

  const handleClick = () => {
    if (isSelecting) {
      resetRecordSelection();
      setIsRecordTableSelectMode(false);
    } else {
      setIsRecordTableSelectMode(true);
    }
  };

  return (
    <LightButton onClick={handleClick}>
      {isSelecting ? <Trans>Done</Trans> : <Trans>Select</Trans>}
    </LightButton>
  );
};

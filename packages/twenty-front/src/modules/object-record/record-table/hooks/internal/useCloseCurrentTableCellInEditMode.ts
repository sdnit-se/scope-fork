import { useStore } from 'jotai';
import { useCallback } from 'react';
import { isDefined } from 'twenty-shared/utils';

import { recordTableCellEditModePositionComponentState } from '@/object-record/record-table/states/recordTableCellEditModePositionComponentState';
import { useRemoveFocusItemFromFocusStackById } from '@/ui/utilities/focus/hooks/useRemoveFocusItemFromFocusStackById';
import { useRemoveLastFocusItemFromFocusStackByComponentType } from '@/ui/utilities/focus/hooks/useRemoveFocusItemFromFocusStackByComponentType';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { useAtomComponentStateCallbackState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateCallbackState';

export const useCloseCurrentTableCellInEditMode = (
  recordTableId?: string,
  inputId?: string,
) => {
  const store = useStore();
  const currentTableCellInEditModePosition = useAtomComponentStateCallbackState(
    recordTableCellEditModePositionComponentState,
    recordTableId,
  );

  const { removeFocusItemFromFocusStackById } =
    useRemoveFocusItemFromFocusStackById();
  const { removeLastFocusItemFromFocusStackByComponentType } =
    useRemoveLastFocusItemFromFocusStackByComponentType();

  return useCallback(() => {
    store.set(currentTableCellInEditModePosition, null);

    if (isDefined(inputId))
      return removeFocusItemFromFocusStackById({ focusId: inputId });

    removeLastFocusItemFromFocusStackByComponentType({
      componentType: FocusComponentType.OPENED_FIELD_INPUT,
    });
  }, [
    store,
    currentTableCellInEditModePosition,
    inputId,
    removeFocusItemFromFocusStackById,
    removeLastFocusItemFromFocusStackByComponentType,
  ]);
};

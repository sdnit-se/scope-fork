import { useStore } from 'jotai';
import { useCallback } from 'react';

import { isTitleCellInEditModeComponentState } from '@/object-record/record-title-cell/states/isTitleCellInEditModeComponentState';
import { usePushFocusItemToFocusStack } from '@/ui/utilities/focus/hooks/usePushFocusItemToFocusStack';
import { useRemoveFocusItemFromFocusStackById } from '@/ui/utilities/focus/hooks/useRemoveFocusItemFromFocusStackById';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';

/** Opens and closes the boxes that a record's name is written in, by the name of the cell. */
export const useRecordTitleCell = () => {
  const store = useStore();
  const { pushFocusItemToFocusStack } = usePushFocusItemToFocusStack();
  const { removeFocusItemFromFocusStackById } =
    useRemoveFocusItemFromFocusStackById();

  const openRecordTitleCell = useCallback(
    (instanceId: string) => {
      pushFocusItemToFocusStack({
        focusId: instanceId,
        component: { type: FocusComponentType.OPENED_FIELD_INPUT, instanceId },
        globalHotkeysConfig: {
          enableGlobalHotkeysConflictingWithKeyboard: false,
          enableGlobalHotkeysWithModifiers: false,
        },
      });
      store.set(
        isTitleCellInEditModeComponentState.atomFamily({ instanceId }),
        true,
      );
    },
    [pushFocusItemToFocusStack, store],
  );
  const closeRecordTitleCell = useCallback(
    (instanceId: string) => {
      store.set(
        isTitleCellInEditModeComponentState.atomFamily({ instanceId }),
        false,
      );
      removeFocusItemFromFocusStackById({ focusId: instanceId });
    },
    [removeFocusItemFromFocusStackById, store],
  );

  return { openRecordTitleCell, closeRecordTitleCell };
};

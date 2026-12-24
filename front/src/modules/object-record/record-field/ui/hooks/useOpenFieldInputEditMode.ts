import { useCallback } from 'react';

import { getRecordFieldInputInstanceId } from '@/object-record/utils/getRecordFieldInputId';
import { usePushFocusItemToFocusStack } from '@/ui/utilities/focus/hooks/usePushFocusItemToFocusStack';
import { useRemoveFocusItemFromFocusStackById } from '@/ui/utilities/focus/hooks/useRemoveFocusItemFromFocusStackById';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';

type Cell = {
  field: string;
  recordId: string;
  prefix?: string;
};

const nameOf = ({ field, recordId, prefix }: Cell) =>
  getRecordFieldInputInstanceId({
    recordId,
    fieldName: field,
    prefix,
  });

/** Gives the keyboard to the input of a cell, and takes it back. */
export const useOpenFieldInputEditMode = () => {
  const { pushFocusItemToFocusStack } = usePushFocusItemToFocusStack();
  const { removeFocusItemFromFocusStackById } =
    useRemoveFocusItemFromFocusStackById();

  const openFieldInput = useCallback(
    (cell: Cell) =>
      pushFocusItemToFocusStack({
        focusId: nameOf(cell),
        component: {
          type: FocusComponentType.OPENED_FIELD_INPUT,
          instanceId: nameOf(cell),
        },
        globalHotkeysConfig: {
          enableGlobalHotkeysConflictingWithKeyboard: false,
        },
      }),
    [pushFocusItemToFocusStack],
  );
  const closeFieldInput = useCallback(
    (cell: Cell) =>
      removeFocusItemFromFocusStackById({ focusId: nameOf(cell) }),
    [removeFocusItemFromFocusStackById],
  );

  return { openFieldInput, closeFieldInput };
};

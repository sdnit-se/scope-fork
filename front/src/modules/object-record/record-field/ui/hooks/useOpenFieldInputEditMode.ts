import { useCallback } from 'react';

import { type FieldDefinition } from '@/object-record/record-field/ui/types/FieldDefinition';
import { type FieldMetadata } from '@/object-record/record-field/ui/types/FieldMetadata';
import { usePushFocusItemToFocusStack } from '@/ui/utilities/focus/hooks/usePushFocusItemToFocusStack';
import { useRemoveFocusItemFromFocusStackById } from '@/ui/utilities/focus/hooks/useRemoveFocusItemFromFocusStackById';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { getRecordFieldInputInstanceId } from '@/object-record/utils/getRecordFieldInputId';

type Cell = {
  fieldDefinition: FieldDefinition<FieldMetadata>;
  recordId: string;
  prefix?: string;
};

const nameOf = ({ fieldDefinition, recordId, prefix }: Cell) =>
  getRecordFieldInputInstanceId({
    recordId,
    fieldName: fieldDefinition.metadata.fieldName,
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

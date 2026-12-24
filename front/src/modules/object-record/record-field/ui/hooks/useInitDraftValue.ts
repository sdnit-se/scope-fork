import { useStore } from 'jotai';
import { useCallback } from 'react';

import { recordFieldInputDraftValueComponentState } from '@/object-record/record-field/ui/states/recordFieldInputDraftValueComponentState';
import { type FieldDefinition } from '@/object-record/record-field/ui/types/FieldDefinition';
import { type FieldMetadata } from '@/object-record/record-field/ui/types/FieldMetadata';

/** Remembers what somebody typed on a cell to open it, for the input that takes over from there. */
export const useInitDraftValue = () => {
  const store = useStore();

  return useCallback(
    ({
      value,
      fieldComponentInstanceId,
    }: {
      value?: string;
      recordId: string;
      fieldDefinition: FieldDefinition<FieldMetadata>;
      fieldComponentInstanceId: string;
    }) =>
      store.set(
        recordFieldInputDraftValueComponentState.atomFamily({
          instanceId: fieldComponentInstanceId,
        }),
        value,
      ),
    [store],
  );
};

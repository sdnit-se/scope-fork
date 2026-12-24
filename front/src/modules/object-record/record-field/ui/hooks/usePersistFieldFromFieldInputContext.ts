import { useCallback, useContext } from 'react';

import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { useSave } from '@/records/useSave';
import { type Values } from '@/records/values';

/** Saves what an input gave on the record of its cell. */
export const usePersistFieldFromFieldInputContext = () => {
  const { fieldDefinition, recordId } = useContext(FieldContext);
  const save = useSave();
  const kind = fieldDefinition.metadata.objectMetadataNameSingular;

  const persistFieldFromFieldInputContext = useCallback(
    (values: Values | undefined) => {
      if (kind !== undefined && values !== undefined) {
        void save(kind, recordId, values);
      }
    },
    [kind, recordId, save],
  );

  return { persistFieldFromFieldInputContext };
};

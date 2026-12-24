import { useCallback, useContext } from 'react';

import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { useInputSave } from '@/records/useSave';
import { type Values } from '@/records/values';

/** Saves what an input gave on the record of its cell. */
export const usePersistFieldFromFieldInputContext = () => {
  const { fieldDefinition, recordId } = useContext(FieldContext);
  const save = useInputSave(
    fieldDefinition.metadata.objectMetadataNameSingular,
    recordId,
  );

  const persistFieldFromFieldInputContext = useCallback(
    (values: Values | undefined) => {
      if (values !== undefined) void save(values);
    },
    [save],
  );

  return { persistFieldFromFieldInputContext };
};

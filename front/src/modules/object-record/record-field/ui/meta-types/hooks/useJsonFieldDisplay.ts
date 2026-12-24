import { useContext } from 'react';

import { type FieldJsonValue } from '@/object-record/record-field/ui/types/FieldMetadata';

import { useRecordFieldValue } from '@/object-record/record-store/hooks/useRecordFieldValue';
import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';

export const useJsonFieldDisplay = () => {
  const { recordId, fieldDefinition, maxWidth, isRecordFieldReadOnly } =
    useContext(FieldContext);

  const fieldName = fieldDefinition.metadata.fieldName;

  const fieldValue = useRecordFieldValue<FieldJsonValue | undefined>(
    recordId,
    fieldName,
    fieldDefinition,
  );

  return {
    maxWidth,
    fieldDefinition,
    fieldValue,
    isRecordFieldReadOnly,
  };
};

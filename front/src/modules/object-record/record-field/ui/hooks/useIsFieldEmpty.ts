import { useContext } from 'react';

import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { useFieldHere } from '@/records/useFieldHere';
import { isEmpty } from '@/records/values';

export const useIsFieldEmpty = () => {
  const { overridenIsFieldEmpty } = useContext(FieldContext);
  const { field, row } = useFieldHere();

  return overridenIsFieldEmpty ?? (field === undefined || isEmpty(field, row));
};

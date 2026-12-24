import { useCallback } from 'react';

import { useFieldHere } from '@/records/useFieldHere';
import { useSave } from '@/records/useSave';

/** Turns the tick box of a cell over. */
export const useToggleEditOnlyInput = () => {
  const { kind, field, row } = useFieldHere();
  const save = useSave();

  return useCallback(() => {
    if (kind && row && field?.type === 'flag') {
      void save(kind.name, row.id, { [field.name]: row[field.name] !== true });
    }
  }, [kind, field, row, save]);
};

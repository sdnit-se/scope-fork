import { useCallback } from 'react';

import { useFieldHere } from '@/records/useFieldHere';
import { useSave } from '@/records/useSave';
import { mayEdit, partsOf } from '@/records/values';

/** Empties the field of a cell, with all that is shown in it. */
export const useClearField = () => {
  const { kind, field, row } = useFieldHere();
  const save = useSave();

  return useCallback(() => {
    if (
      !kind ||
      !field ||
      !row ||
      field.needed ||
      field.type === 'links' ||
      !mayEdit(kind, field, row)
    ) {
      return;
    }
    void save(
      kind.name,
      row.id,
      Object.fromEntries(
        partsOf(field)
          .filter((part) => part !== field.name || field.sets)
          .map((part) => [part, null]),
      ),
    );
  }, [kind, field, row, save]);
};

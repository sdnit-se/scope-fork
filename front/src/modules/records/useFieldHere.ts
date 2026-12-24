import { useContext } from 'react';

import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { fieldOf, useKind } from '@/records/kinds';
import { type Row } from '@/records/values';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';

/** The kind, the field and the record that a cell is about. */
export const useFieldHere = () => {
  const { kind: name, field, recordId } = useContext(FieldContext);
  const kind = useKind(name);
  const row = useAtomFamilyStateValue(recordStoreFamilyState, recordId) as
    Row | null | undefined;

  return { kind, field: fieldOf(kind, field), row };
};

import { recordFieldInputDraftValueComponentState } from '@/object-record/record-field/ui/states/recordFieldInputDraftValueComponentState';
import { Input } from '@/records/Input';
import { useFieldHere } from '@/records/useFieldHere';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';

/** Edits what the record of a cell has in its field. */
export const FieldInput = () => {
  const { kind, field, row } = useFieldHere();
  const typed = useAtomComponentStateValue(
    recordFieldInputDraftValueComponentState,
  );

  return (
    kind && field && <Input kind={kind} field={field} row={row} typed={typed} />
  );
};

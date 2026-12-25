import { useContext } from 'react';
import { type Field } from 'scope';

import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { type Row } from '@/records/values';
import { FieldInputContainer } from '@/ui/field/input/components/FieldInputContainer';
import { TextAreaInput } from '@/ui/field/input/components/TextAreaInput';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';
import { word } from '~/areas/word';

type PlainInputProps = {
  field: Field;
  row: Row | null | undefined;
  typed?: string;
  /** Whether Enter begins a new line. Else it saves. */
  hasLines: boolean;
};

/** Edits long text without any looks. */
export const PlainInput = ({
  field,
  row,
  typed,
  hasLines,
}: PlainInputProps) => {
  const events = useContext(FieldInputEventContext);
  const out = (text: string) => ({
    newValue: { [field.name]: text.trim() === '' ? null : text },
  });

  return (
    <FieldInputContainer>
      <TextAreaInput
        instanceId={useAvailableComponentInstanceIdOrThrow(
          RecordFieldComponentInstanceContext,
        )}
        autoFocus
        placeholder={word(field.words)}
        value={typed ?? String(row?.[field.name] ?? '')}
        onEnter={hasLines ? undefined : (text) => events.onEnter?.(out(text))}
        onEscape={(text) => events.onEscape?.(out(text))}
        onTab={(text) => events.onTab?.(out(text))}
        onShiftTab={(text) => events.onShiftTab?.(out(text))}
        onClickOutside={(event, text) =>
          events.onClickOutside?.({ ...out(text), event })
        }
      />
    </FieldInputContainer>
  );
};

import { styled } from '@linaria/react';
import { useContext, useRef, useState } from 'react';
import { type Field, type Kind } from 'scope';
import { themeCssVariables } from 'twenty-ui/theme';

import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { fieldOf } from '@/records/kinds';
import { type Row, type Values } from '@/records/values';
import { FieldInputContainer } from '@/ui/field/input/components/FieldInputContainer';
import { TextInput } from '@/ui/input/components/TextInput';
import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';
import { word } from '~/areas/word';

const StyledParts = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  padding: ${themeCssVariables.spacing[2]};
  width: 100%;
`;

type PartsInputProps = {
  kind: Kind;
  field: Field;
  row: Row | null | undefined;
  typed?: string;
};

/** Edits what is worked out of several fields, such as an address, with a box for each of them. */
export const PartsInput = ({ kind, field, row, typed }: PartsInputProps) => {
  const { onEnter, onEscape, onClickOutside, onTab, onShiftTab } = useContext(
    FieldInputEventContext,
  );
  const id = useAvailableComponentInstanceIdOrThrow(
    RecordFieldComponentInstanceContext,
  );
  const parts = (field.reads ?? []).flatMap(
    (part) => fieldOf(kind, part) ?? [],
  );
  const [was] = useState(() =>
    Object.fromEntries(
      parts.map(({ name }) => [name, String(row?.[name] ?? '')]),
    ),
  );
  const [texts, setTexts] = useState(() =>
    typed === undefined || parts.length === 0
      ? was
      : { ...was, [parts[0].name]: typed },
  );
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  const kept = (
    now: typeof texts,
  ): { newValue: Values; skipPersist: boolean } => {
    const changed = Object.entries(now).filter(
      ([name, text]) => text.trim() !== was[name].trim(),
    );

    return {
      newValue: Object.fromEntries(
        changed.map(([name, text]) => [name, text.trim() || null]),
      ),
      skipPersist: changed.length === 0,
    };
  };

  useRegisterInputEvents({
    focusId: id,
    inputRef: box,
    inputValue: texts,
    onEnter: (now) => onEnter?.(kept(now)),
    onEscape: (now) => onEscape?.(kept(now)),
    onTab: (now) => {
      const next = boxes.current[at + 1];
      if (next) next.focus();
      else onTab?.(kept(now));
    },
    onShiftTab: (now) => {
      const before = boxes.current[at - 1];
      if (before) before.focus();
      else onShiftTab?.(kept(now));
    },
    onClickOutside: (event, now) => onClickOutside?.({ ...kept(now), event }),
  });

  return (
    <FieldInputContainer>
      <StyledParts ref={box}>
        {parts.map(({ name, words }, nr) => (
          <TextInput
            key={name}
            ref={(input) => {
              boxes.current[nr] = input;
            }}
            autoFocus={nr === 0}
            fullWidth
            ignorePasswordManagers
            label={word(words)}
            value={texts[name]}
            onChange={(text) => setTexts({ ...texts, [name]: text })}
            onFocus={() => setAt(nr)}
          />
        ))}
      </StyledParts>
    </FieldInputContainer>
  );
};

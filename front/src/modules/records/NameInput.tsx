import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useContext, useRef, useState } from 'react';

import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { type Row, type Values } from '@/records/values';
import { FieldInputContainer } from '@/ui/field/input/components/FieldInputContainer';
import { FieldInputDetailsToggleRow } from '@/ui/field/input/components/FieldInputDetailsToggleRow';
import { StyledFieldInputDetails } from '@/ui/field/input/components/StyledFieldInputDetails';
import { StyledTextInput } from '@/ui/field/input/components/TextInput';
import { TextInput } from '@/ui/input/components/TextInput';
import { PASSWORD_MANAGER_IGNORE_ATTRIBUTES } from '@/ui/input/constants/PasswordManagerIgnoreAttributes';
import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';

const StyledName = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
`;

type Name = { given: string; family: string };

/** The first word is the first name, unless the first name that is there has several and still stands first. */
export const nameFrom = (text: string, now: Name): Name => {
  const typed = text.trim();
  if (now.given.includes(' ') && `${typed} `.startsWith(`${now.given} `)) {
    return { given: now.given, family: typed.slice(now.given.length).trim() };
  }
  const [given, ...family] = typed.split(/\s+/);
  if (now.given === '' && now.family !== '' && family.length === 0) {
    return { given: '', family: given };
  }

  return { given, family: family.join(' ') };
};

/** Characters without width keep password managers from taking the box for a sign-in. */
const apart = (text: string) => `${text[0]}\u200C\u200C${text.slice(1)}`;

/** Edits a name whole, or its first and last name each in a box. */
export const NameInput = ({
  row,
  typed,
}: {
  row: Row | null | undefined;
  typed?: string;
}) => {
  const { t } = useLingui();
  const { onEnter, onEscape, onClickOutside, onTab, onShiftTab } = useContext(
    FieldInputEventContext,
  );
  const id = useAvailableComponentInstanceIdOrThrow(
    RecordFieldComponentInstanceContext,
  );
  const [name, setName] = useState<Name>(() =>
    typed === undefined
      ? { given: String(row?.given ?? ''), family: String(row?.family ?? '') }
      : { given: typed, family: '' },
  );
  const [was] = useState(typed === undefined ? name : undefined);
  const [text, setText] = useState(`${name.given} ${name.family}`.trim());
  const [isOpen, setIsOpen] = useState(false);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const whole = useRef<HTMLInputElement>(null);
  const given = useRef<HTMLInputElement>(null);
  const family = useRef<HTMLInputElement>(null);
  const boxes = isOpen ? [whole, given, family] : [whole];

  const part = (next: Name) => {
    setName(next);
    setText(`${next.given} ${next.family}`.trim());
  };
  const kept = (name: Name): { newValue: Values; skipPersist: boolean } => ({
    newValue: {
      given: name.given.trim() || null,
      family: name.family.trim() || null,
    },
    skipPersist: name.given === was?.given && name.family === was.family,
  });

  useRegisterInputEvents({
    focusId: id,
    inputRef: box,
    inputValue: name,
    onEnter: (name) => onEnter?.(kept(name)),
    onEscape: (name) => onEscape?.(kept(name)),
    onTab: (name) => {
      const next = boxes[at + 1];
      if (next === undefined) onTab?.(kept(name));
      else next.current?.focus();
    },
    onShiftTab: (name) => {
      const before = boxes[at - 1];
      if (before === undefined) onShiftTab?.(kept(name));
      else before.current?.focus();
    },
    onClickOutside: (event, name) => onClickOutside?.({ ...kept(name), event }),
  });

  return (
    <FieldInputContainer>
      <StyledName ref={box}>
        <FieldInputDetailsToggleRow
          isExpanded={isOpen}
          toggleLabel={t`Name details`}
          onToggle={() => {
            if (isOpen) whole.current?.focus();
            setIsOpen(!isOpen);
          }}
        >
          <StyledTextInput
            ref={whole}
            autoFocus
            autoComplete="off"
            {...PASSWORD_MANAGER_IGNORE_ATTRIBUTES}
            aria-label={t`Full name`}
            placeholder={apart(t`Full name`)}
            value={text}
            onChange={({ target }) => {
              setText(target.value);
              setName(nameFrom(target.value, name));
            }}
            onFocus={() => setAt(0)}
            onClick={(event) => event.stopPropagation()}
          />
        </FieldInputDetailsToggleRow>
        {isOpen && (
          <StyledFieldInputDetails>
            <TextInput
              ref={given}
              label={t`First name`}
              value={name.given}
              placeholder={apart(t`First name`)}
              fullWidth
              ignorePasswordManagers
              onChange={(given) => part({ ...name, given })}
              onFocus={() => setAt(1)}
            />
            <TextInput
              ref={family}
              label={t`Last name`}
              value={name.family}
              placeholder={apart(t`Last name`)}
              fullWidth
              ignorePasswordManagers
              onChange={(family) => part({ ...name, family })}
              onFocus={() => setAt(2)}
            />
          </StyledFieldInputDetails>
        )}
      </StyledName>
    </FieldInputContainer>
  );
};

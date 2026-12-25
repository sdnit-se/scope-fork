import { styled } from '@linaria/react';
import { useEffect, useRef, useState } from 'react';
import { themeCssVariables } from 'twenty-ui/theme';

const StyledLine = styled.input`
  background: transparent;
  border: none;
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.primary};
  font-family: ${themeCssVariables.font.family};
  font-size: ${themeCssVariables.font.size.md};
  height: ${themeCssVariables.spacing[8]};
  outline: none;
  padding: 0 ${themeCssVariables.spacing[2]};
  width: 100%;

  &:focus {
    box-shadow: inset 0 -1px 0 ${themeCssVariables.color.blue};
  }

  &[aria-invalid] {
    box-shadow: inset 0 -1px 0 ${themeCssVariables.color.red};
  }

  &::placeholder {
    color: ${themeCssVariables.font.color.light};
  }
`;

type TypedLineProps = {
  label: string;
  text: string;
  isWrong?: boolean;
  /** Whether it takes the keyboard when it opens: with all of it marked, so that what is typed takes its place, or at its end to go on. */
  opens?: 'marked' | 'atEnd';
  onType: (text: string) => void;
};

/** A box over a calendar where a day or a time is typed the way one likes. */
export const TypedLine = ({
  label,
  text,
  isWrong,
  opens,
  onType,
}: TypedLineProps) => {
  const line = useRef<HTMLInputElement>(null);
  const [how] = useState(opens);
  useEffect(() => {
    if (how === undefined) return;
    line.current?.focus();
    if (how === 'marked') line.current?.select();
  }, [how]);

  return (
    <StyledLine
      ref={line}
      type="text"
      aria-label={label}
      placeholder={label}
      autoComplete="off"
      aria-invalid={isWrong || undefined}
      value={text}
      onChange={({ target }) => onType(target.value)}
    />
  );
};

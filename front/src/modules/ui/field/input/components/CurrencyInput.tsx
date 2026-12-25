import { styled } from '@linaria/react';
import { useRef } from 'react';

import { CurrencyPlace } from '@/ui/field/input/components/CurrencyPlace';
import { InputSorry } from '@/ui/field/input/components/InputSorry';
import { ComesAfter } from '@/ui/input/components/ComesAfter';
import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';
import { themeCssVariables } from 'twenty-ui/theme';
import { soon } from '~/utils/soon';

const StyledInput = styled.div`
  display: contents;

  > input {
    background-color: transparent;
    border: none;
    color: ${themeCssVariables.font.color.primary};
    font-family: ${themeCssVariables.font.family};
    font-size: inherit;
    font-weight: inherit;
    margin: 0;
    outline: none;
    padding: ${themeCssVariables.spacing[0]} ${themeCssVariables.spacing[1.5]};

    &::placeholder,
    &::-webkit-input-placeholder {
      color: ${themeCssVariables.font.color.light};
      font-family: ${themeCssVariables.font.family};
      font-weight: ${themeCssVariables.font.weight.medium};
    }

    width: 100%;
  }
`;

const StyledContainer = styled.div`
  align-items: center;

  display: flex;
  justify-content: center;
`;

const CurrencyChoice = soon(
  () =>
    import('@/ui/field/input/components/CurrencyChoice').then((it) => ({
      default: it.CurrencyChoice,
    })),
  undefined,
  { isFirst: true },
);

export type CurrencyInputProps = {
  instanceId: string;
  placeholder?: string;
  autoFocus?: boolean;
  /** What stands in the box, as it is typed. */
  value: string;
  /** What is wrong with it. */
  sorry?: string;
  currencyCode: string;
  onEnter: (newText: string) => void;
  onEscape: (newText: string) => void;
  onTab?: (newText: string) => void;
  onShiftTab?: (newText: string) => void;
  onClickOutside: (event: MouseEvent | TouchEvent, inputValue: string) => void;
  /** `isAtEnd` says whether it was typed at the end of what stands there. */
  onChange?: (newText: string, isAtEnd: boolean) => void;
  onSelect?: (newText: string) => void;
};

export const CurrencyInput = ({
  instanceId,
  autoFocus,
  value,
  sorry,
  currencyCode,
  placeholder,
  onEnter,
  onEscape,
  onTab,
  onShiftTab,
  onClickOutside,
  onChange,
  onSelect,
}: CurrencyInputProps) => {
  const wrapperRef = useRef<HTMLDivElement>(null);

  useRegisterInputEvents({
    focusId: instanceId,
    inputRef: wrapperRef,
    inputValue: value,
    onEnter,
    onEscape,
    onClickOutside,
    onTab,
    onShiftTab,
  });

  return (
    <div ref={wrapperRef}>
      <StyledContainer>
        <ComesAfter meanwhile={<CurrencyPlace code={currencyCode} />}>
          <CurrencyChoice
            code={currencyCode}
            onChange={(code) => onSelect?.(code)}
          />
        </ComesAfter>
        <StyledInput>
          <input
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={sorry !== undefined || undefined}
            placeholder={placeholder}
            autoFocus={autoFocus}
            value={value}
            onChange={({ target }) =>
              onChange?.(
                target.value,
                target.selectionStart === target.value.length,
              )
            }
          />
        </StyledInput>
      </StyledContainer>
      <InputSorry sorry={sorry} />
    </div>
  );
};

import { isDefined } from 'twenty-shared/utils';
import { styled } from '@linaria/react';
import { type MouseEvent as Press, useRef } from 'react';

import { InputSorry } from '@/ui/field/input/components/InputSorry';
import { useMarksAll } from '@/ui/input/hooks/useMarksAll';
import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';
import { CURRENCIES } from '@/ui/input/components/internal/currency/constants/Currencies';
import { CurrencyPickerDropdownButton } from '@/ui/input/components/internal/currency/components/CurrencyPickerDropdownButton';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';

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

const StyledIcon = styled.div`
  align-items: center;
  display: flex;
  padding-left: ${themeCssVariables.spacing[1]};
`;

/** The second press of a double one on a cell falls on what the first has opened over it, and is none on the currency. */
const passOver = (event: Press) => {
  if (event.detail !== 2) return;
  event.preventDefault();
  event.stopPropagation();
};

export type CurrencyInputProps = {
  instanceId: string;
  placeholder?: string;
  autoFocus?: boolean;
  selectOnFocus?: boolean;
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
  selectOnFocus = false,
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
  const theme = useTheme();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const marksAll = useMarksAll(selectOnFocus);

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

  const Icon = CURRENCIES.find(({ value }) => value === currencyCode)?.Icon;

  return (
    <div ref={wrapperRef}>
      <StyledContainer>
        <div onMouseDownCapture={passOver} onClickCapture={passOver}>
          <CurrencyPickerDropdownButton
            selectedCurrencyCode={currencyCode}
            onChange={(code) => onSelect?.(code)}
          />
        </div>
        <StyledIcon>
          {isDefined(Icon) && (
            <Icon
              color={theme.font.color.tertiary}
              size={theme.icon.size.md}
              stroke={theme.icon.stroke.sm}
            />
          )}
        </StyledIcon>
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
            {...marksAll}
          />
        </StyledInput>
      </StyledContainer>
      <InputSorry sorry={sorry} />
    </div>
  );
};

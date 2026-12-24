import { isDefined } from 'twenty-shared/utils';
import { styled } from '@linaria/react';
import { useRef } from 'react';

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

const StyledSorry = styled.p`
  color: ${themeCssVariables.color.red};
  font-size: ${themeCssVariables.font.size.sm};
  margin: 0;
  max-width: 260px;
  padding: ${themeCssVariables.spacing[1]} ${themeCssVariables.spacing[2]};
`;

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
  onChange?: (newText: string) => void;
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
  const theme = useTheme();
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

  const Icon = CURRENCIES.find(({ value }) => value === currencyCode)?.Icon;

  return (
    <div ref={wrapperRef}>
      <StyledContainer>
        <CurrencyPickerDropdownButton
          selectedCurrencyCode={currencyCode}
          onChange={(code) => onSelect?.(code)}
        />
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
            onChange={({ target }) => onChange?.(target.value)}
          />
        </StyledInput>
      </StyledContainer>
      {sorry !== undefined && <StyledSorry role="alert">{sorry}</StyledSorry>}
    </div>
  );
};

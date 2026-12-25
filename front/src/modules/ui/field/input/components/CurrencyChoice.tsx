import { type MouseEvent as Press } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { useTheme } from 'twenty-ui/theme';

import { CurrencyPickerDropdownButton } from '@/ui/input/components/internal/currency/components/CurrencyPickerDropdownButton';
import { CURRENCIES } from '@/ui/input/components/internal/currency/constants/Currencies';
import { StyledIcon } from '@/ui/field/input/components/CurrencyPlace';

/** The second press of a double one on a cell falls on what the first has opened over it, and is none on the currency. */
const passOver = (event: Press) => {
  if (event.detail !== 2) return;
  event.preventDefault();
  event.stopPropagation();
};

type CurrencyChoiceProps = {
  code: string;
  onChange: (code: string) => void;
};

/** The currency beside an amount, with the list of all to choose from. */
export const CurrencyChoice = ({ code, onChange }: CurrencyChoiceProps) => {
  const theme = useTheme();
  const Icon = CURRENCIES.find(({ value }) => value === code)?.Icon;

  return (
    <>
      <div onMouseDownCapture={passOver} onClickCapture={passOver}>
        <CurrencyPickerDropdownButton
          selectedCurrencyCode={code}
          onChange={onChange}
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
    </>
  );
};

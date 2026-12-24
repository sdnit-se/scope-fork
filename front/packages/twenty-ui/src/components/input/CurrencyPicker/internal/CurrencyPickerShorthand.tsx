import { Dropdown } from '@ui/components/navigation/Dropdown/Dropdown';

import { type CurrencyPickerProps } from '../types/CurrencyPickerProps';
import { CurrencyPickerOptions } from './CurrencyPickerOptions';
import { CurrencyPickerRoot } from './CurrencyPickerRoot';
import { CurrencyPickerTrigger } from './CurrencyPickerTrigger';

export const CurrencyPickerShorthand = ({
  currencies,
  value,
  defaultValue,
  onValueChange,
  closeOnSelect,
  disabled,
  selectedFirst,
  getOptionLabel,
  getSearchText,
  renderValue,
  open,
  defaultOpen,
  onOpenChange,
  onEscapeKeyDown,
  onInteractOutside,
  triggerProps,
  contentProps,
  optionsProps,
  ...props
}: CurrencyPickerProps) => (
  <Dropdown.Root
    type="picker"
    open={open}
    defaultOpen={defaultOpen}
    onOpenChange={onOpenChange}
    onEscapeKeyDown={onEscapeKeyDown}
    onInteractOutside={onInteractOutside}
  >
    <CurrencyPickerRoot
      currencies={currencies}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      closeOnSelect={closeOnSelect}
      disabled={disabled}
      selectedFirst={selectedFirst}
      getOptionLabel={getOptionLabel}
      getSearchText={getSearchText}
      renderValue={renderValue}
    >
      <CurrencyPickerTrigger {...props} {...triggerProps} />
      <Dropdown.Content {...contentProps}>
        <CurrencyPickerOptions {...optionsProps} />
      </Dropdown.Content>
    </CurrencyPickerRoot>
  </Dropdown.Root>
);

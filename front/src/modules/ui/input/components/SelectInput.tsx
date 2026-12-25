import { t } from '@lingui/core/macro';
import { isNonEmptyString } from '@sniptt/guards';
import { createElement, useState } from 'react';
import { isDefined, isNonEmptyArray } from 'twenty-shared/utils';
import { Dropdown } from 'twenty-ui/components/navigation';
import { Tag } from 'twenty-ui/primitives/data-display';
import { type SelectOption } from 'twenty-ui/primitives/input';
import { AddSelectOptionDropdownSection } from '@/ui/input/components/AddSelectOptionDropdownSection';
import { filterSelectOptionsBySearch } from '@/ui/input/utils/filterSelectOptionsBySearch';
import { normalizeSearchText } from 'twenty-ui/utilities';

type SelectInputProps = {
  /** What somebody has typed already, before it opened. */
  typed?: string;
  /** Hears what is typed to find one. */
  onWords?: (words: string) => void;
  onOptionSelected: (selectedOption: SelectOption) => void;
  options: SelectOption[];
  value?: string | null;
  onClear?: () => void;
  onAddSelectOption?: (optionName: string) => void;
};

export const SelectInput = ({
  typed = '',
  onWords,
  onOptionSelected,
  onClear,
  options,
  value,
  onAddSelectOption,
}: SelectInputProps) => {
  const [searchFilter, setSearchFilter] = useState(typed);
  const isSearching = isNonEmptyString(searchFilter.trim());
  const filteredOptions = filterSelectOptionsBySearch({
    options,
    searchFilter,
  });
  const selectedOption = filteredOptions.find(
    (option) => option.value === value,
  );
  const optionsInDropdown = isDefined(selectedOption)
    ? [
        selectedOption,
        ...filteredOptions.filter(
          (option) => option.value !== selectedOption.value,
        ),
      ]
    : filteredOptions;
  const emptyLabel = t`Nothing chosen`;
  const shouldShowClearOption =
    isDefined(onClear) &&
    normalizeSearchText(emptyLabel).includes(normalizeSearchText(searchFilter));

  const isNothingFound =
    !shouldShowClearOption && !isNonEmptyArray(optionsInDropdown);

  const clearOptionItem = shouldShowClearOption ? (
    <Dropdown.OptionItem
      data-is=""
      onSelect={onClear}
      selected={!isNonEmptyString(value)}
      closeOnSelect={false}
    >
      <Tag color="transparent" borderStyle="dashed" variant="outline">
        {emptyLabel}
      </Tag>
    </Dropdown.OptionItem>
  ) : null;

  return (
    <>
      <Dropdown.Search
        value={searchFilter}
        onValueChange={(words) => {
          setSearchFilter(words);
          onWords?.(words);
        }}
        placeholder={t`Search`}
        aria-label={t`Search`}
        data-finds-nothing={isSearching && isNothingFound ? '' : undefined}
      />
      <Dropdown.Separator />
      <Dropdown.Section scrollable>
        {!isSearching && clearOptionItem}
        {optionsInDropdown.map((option) => (
          <Dropdown.OptionItem
            key={option.value}
            data-is={option.value}
            onSelect={() => onOptionSelected(option)}
            selected={option.value === value}
            closeOnSelect={false}
          >
            <Tag
              color={option.color ?? 'transparent'}
              startIcon={
                isDefined(option.Icon) ? createElement(option.Icon) : undefined
              }
            >
              {option.label}
            </Tag>
          </Dropdown.OptionItem>
        ))}
        {isSearching && clearOptionItem}
        {isNothingFound && (
          <Dropdown.Empty>{t`No option found`}</Dropdown.Empty>
        )}
      </Dropdown.Section>
      <AddSelectOptionDropdownSection
        searchFilter={searchFilter}
        filteredOptions={filteredOptions}
        onAddSelectOption={onAddSelectOption}
      />
    </>
  );
};

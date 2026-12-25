import { msg } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { forwardRef, type InputHTMLAttributes } from 'react';
import { themeCssVariables } from 'twenty-ui/theme';

const StyledDropdownMenuSearchInputContainer = styled.div`
  --vertical-padding: ${themeCssVariables.spacing[2]};
  align-items: center;
  /* min-height below is sized against the content box. */
  box-sizing: content-box;
  display: flex;
  flex-direction: row;
  min-height: calc(36px - 2 * var(--vertical-padding));
  padding: var(--vertical-padding) 0;

  width: 100%;
`;

const StyledInput = styled.input`
  background-color: transparent;
  background-color: transparent;
  border: none;
  color: ${themeCssVariables.font.color.primary};
  font-family: ${themeCssVariables.font.family};
  font-size: ${themeCssVariables.font.size.sm};
  font-size: inherit;
  font-weight: inherit;

  &::placeholder,
  &::-webkit-input-placeholder {
    color: ${themeCssVariables.font.color.light};
    font-family: ${themeCssVariables.font.family};
    font-weight: ${themeCssVariables.font.weight.medium};
  }

  outline: none;
  padding: ${themeCssVariables.spacing[0]} ${themeCssVariables.spacing[2]};
  width: 100%;

  &[type='number']::-webkit-outer-spin-button,
  &[type='number']::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  &[type='number'] {
    -moz-appearance: textfield;
  }
`;

const defaultSearchPlaceholder = msg`Search`;

type DropdownMenuSearchInputProps = InputHTMLAttributes<HTMLInputElement> & {
  /** There while nothing goes by the words in it. */
  'data-finds-nothing'?: '';
};

export const DropdownMenuSearchInput = forwardRef<
  HTMLInputElement,
  DropdownMenuSearchInputProps
>(({ value, onChange, onKeyDown, placeholder, type, ...props }, ref) => {
  const { i18n } = useLingui();
  const translatedPlaceholder = placeholder ?? i18n._(defaultSearchPlaceholder);
  return (
    <StyledDropdownMenuSearchInputContainer>
      <StyledInput
        autoComplete="off"
        {...{
          onChange,
          onKeyDown,
          placeholder: translatedPlaceholder,
          type,
          value,
        }}
        // In a dropdown, Enter picks the first of what it finds, and the arrows go from it to them.
        data-dropdown-search=""
        data-finds-nothing={props['data-finds-nothing']}
        aria-busy={props['aria-busy']}
        ref={ref}
      />
    </StyledDropdownMenuSearchInputContainer>
  );
});

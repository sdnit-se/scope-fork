import { styled } from '@linaria/react';
import { IconChevronDown } from 'twenty-ui/icon';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

export const StyledIcon = styled.div`
  align-items: center;
  display: flex;
  padding-left: ${themeCssVariables.spacing[1]};
`;

/* As the button of the list is, or the amount beside it would move when that comes. */
const StyledCode = styled.span`
  align-items: center;
  border-inline-end: 1px solid ${themeCssVariables.border.color.medium};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.tertiary};
  display: inline-flex;
  flex-shrink: 0;
  font-weight: ${themeCssVariables.font.weight.medium};
  gap: ${themeCssVariables.spacing[1]};
  height: 32px;
  padding: 0 ${themeCssVariables.spacing[2]};
`;

/** The currency beside an amount, until the list to choose another from is there. */
export const CurrencyPlace = ({ code }: { code: string }) => {
  const theme = useTheme();

  return (
    <>
      <div>
        <StyledCode>
          {code}
          <IconChevronDown aria-hidden size={theme.icon.size.sm} />
        </StyledCode>
      </div>
      <StyledIcon>
        <div style={{ width: theme.icon.size.md }} />
      </StyledIcon>
    </>
  );
};

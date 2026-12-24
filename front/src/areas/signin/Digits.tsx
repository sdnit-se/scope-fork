import { styled } from '@linaria/react';
import { OTPInput } from 'input-otp';
import { themeCssVariables } from 'twenty-ui/theme';

const StyledDigits = styled.div`
  display: flex;
  gap: ${themeCssVariables.spacing[1]};

  &:has(:disabled) {
    opacity: 0.3;
  }
`;

const StyledDigit = styled.div<{ isActive: boolean }>`
  align-items: center;
  background: ${themeCssVariables.background.primary};
  border: 1px solid
    ${({ isActive }) =>
      isActive
        ? themeCssVariables.color.blue
        : themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.sm};
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  font-size: ${themeCssVariables.font.size.xxl};
  height: 56px;
  justify-content: center;
  width: 40px;

  &:nth-of-type(4) {
    margin-left: ${themeCssVariables.spacing[4]};
  }
`;

type DigitsProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onComplete: (value: string) => void;
  disabled?: boolean;
};

/** Six digits from an authenticator app. */
export const Digits = ({ label, ...input }: DigitsProps) => (
  <OTPInput
    {...input}
    aria-label={label}
    autoFocus
    maxLength={6}
    render={({ slots }) => (
      <StyledDigits>
        {slots.map(({ char, isActive }, index) => (
          <StyledDigit key={index} isActive={isActive}>
            {char}
          </StyledDigit>
        ))}
      </StyledDigits>
    )}
  />
);

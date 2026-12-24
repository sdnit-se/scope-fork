import { styled } from '@linaria/react';
import { type ComponentProps } from 'react';
import { type IconComponent, IconX } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

const Box = styled.div`
  align-items: center;
  background: ${themeCssVariables.accent.quaternary};
  border: 1px solid ${themeCssVariables.accent.tertiary};
  border-radius: ${themeCssVariables.border.radius.smRound};
  box-sizing: border-box;
  color: ${themeCssVariables.color.blue};
  column-gap: ${themeCssVariables.spacing[1]};
  corner-shape: round;
  cursor: pointer;
  display: flex;
  flex-shrink: 0;
  font-size: ${themeCssVariables.font.size.sm};
  font-weight: ${themeCssVariables.font.weight.medium};
  height: 24px;
  max-width: 320px;
  padding: ${themeCssVariables.spacing[0.5]};
  padding-left: ${themeCssVariables.spacing[1]};
  user-select: none;
  white-space: nowrap;

  &[data-danger] {
    background: ${themeCssVariables.background.danger};
    border-color: ${themeCssVariables.border.color.danger};
    color: ${themeCssVariables.color.red};
  }

  & > span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  & > span > small {
    font-size: inherit;
    font-weight: ${themeCssVariables.font.weight.regular};
  }

  & > button {
    align-items: center;
    background: none;
    border: none;
    color: inherit;
    cursor: pointer;
    display: flex;
    height: 20px;
    justify-content: center;
    padding: 0;
    width: 20px;
  }
`;

type ChipProps = Omit<ComponentProps<'div'>, 'children'> & { Icon: IconComponent; name: string; value: string; isDanger?: boolean; onRemove: () => void };

/** A test or an order that the list has, which a click changes and the cross takes away. */
export const Chip = ({ Icon, name, value, isDanger, onRemove, ...rest }: ChipProps) => (
  <Box {...(rest.onClick && { role: 'button', tabIndex: 0, onKeyDown: (event) => event.key === 'Enter' && event.target === event.currentTarget && event.currentTarget.click() })} {...rest} data-danger={isDanger || undefined}>
    <Icon size={14} style={{ flexShrink: 0 }} />
    <span>
      {name}
      <small>{value}</small>
    </span>
    <button
      type="button"
      data-testid={`remove-icon-${name}`}
      onClick={(event) => {
        event.stopPropagation();
        onRemove();
      }}
    >
      <IconX size={14} />
    </button>
  </Box>
);

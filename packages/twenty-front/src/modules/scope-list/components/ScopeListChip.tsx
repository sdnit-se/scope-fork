import { css } from '@linaria/core';
import { type ReactNode } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { themeCssVariables } from 'twenty-ui/theme';

import { isNavigationModifierPressed } from '@/ui/navigation/utils/isNavigationModifierPressed';
import { getChipLabel } from '@/ui/field/display/utils/getChipLabel';

const chipClassName = css`
  align-items: center;
  background: ${themeCssVariables.background.transparent.light};
  border-radius: ${themeCssVariables.border.radius.smRound};
  box-sizing: content-box;
  color: ${themeCssVariables.font.color.primary};
  corner-shape: round;
  display: inline-flex;
  gap: ${themeCssVariables.spacing[1]};
  height: ${themeCssVariables.spacing[3]};
  max-width: 100%;
  padding: ${themeCssVariables.spacing[1]};
  text-decoration: none;
  user-select: none;

  &[data-variant='plain'] {
    background: transparent;
    padding-left: 0;
  }

  &[data-clickable]:hover {
    background: ${themeCssVariables.background.transparent.medium};
  }
`;

const labelClassName = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

type ScopeListChipProps = {
  name: string;
  avatar: ReactNode;
  variant: 'soft' | 'plain';
  maxWidth?: number;
  href?: string;
  onClick?: () => void;
};

export const ScopeListChip = ({
  name,
  avatar,
  variant,
  maxWidth,
  onClick,
  href,
}: ScopeListChipProps) => {
  const Chip = isDefined(href) ? 'a' : 'span';

  return (
    <Chip
      href={href}
      className={chipClassName}
      data-variant={variant}
      style={
        isDefined(maxWidth)
          ? {
              maxWidth: `calc(${maxWidth}px - ${variant === 'plain' ? 1 : 2} * ${themeCssVariables.spacing[1]})`,
            }
          : undefined
      }
      data-clickable={isDefined(href) || undefined}
      onClick={
        isDefined(href)
          ? (event) => {
              if (isNavigationModifierPressed(event)) {
                event.stopPropagation();
              } else {
                event.preventDefault();
                // Keyboard activation dispatches a click without a preceding mouse down.
                if (event.detail === 0) onClick?.();
              }
            }
          : undefined
      }
      onMouseDown={
        isDefined(onClick)
          ? (event) => !isNavigationModifierPressed(event) && onClick()
          : undefined
      }
    >
      {avatar}
      <span data-scope-label="" className={labelClassName}>
        {getChipLabel(name).content}
      </span>
    </Chip>
  );
};

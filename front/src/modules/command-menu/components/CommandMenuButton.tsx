import { t } from '@lingui/core/macro';
import { IconButton } from 'twenty-ui/components/input';
import { type IconComponent } from 'twenty-ui/icon';
import { Tooltip } from 'twenty-ui/primitives/surfaces';

import { NavigationButton } from '@/ui/input/components/NavigationButton';
import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';

/** A button above a page: its icon, with a text beside it if it has one. What it does, and its keys, show when the pointer rests on it. */
export const CommandMenuButton = ({
  label,
  text,
  keys,
  Icon,
  isAtWork = false,
  isMain = false,
  onClick,
}: {
  label: string;
  text?: string;
  keys?: string[];
  Icon: IconComponent;
  isAtWork?: boolean;
  isMain?: boolean;
  onClick?: () => void;
}) => {
  const shown = isAtWork ? t`Preparing…` : text;
  const usual = {
    size: 'sm',
    variant: isMain ? 'solid' : 'outline',
    color: isMain ? 'accent' : 'neutral',
    'aria-label': label,
    disabled: isAtWork,
    onClick: isAtWork ? undefined : onClick,
  } as const;

  return (
    <Tooltip
      content={keys ? `${label} (${keys.join(' → ')})` : label}
      delay={TooltipDelay.longDelay}
      side="bottom"
      sideOffset={5}
      disabled={!keys && shown !== undefined}
    >
      <div>
        {shown === undefined ? (
          <IconButton {...usual}>
            <Icon />
          </IconButton>
        ) : (
          <NavigationButton {...usual} startIcon={<Icon />} loading={isAtWork}>
            {shown}
          </NavigationButton>
        )}
      </div>
    </Tooltip>
  );
};

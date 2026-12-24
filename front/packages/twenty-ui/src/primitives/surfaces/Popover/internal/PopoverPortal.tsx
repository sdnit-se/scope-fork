import { Popover as PopoverPrimitive } from '@base-ui/react/popover';
import { isUndefined } from '@sniptt/guards';

import { useThemeContainer } from '@ui/theme';

import { type PopoverPortalProps } from '../types/PopoverPortalProps';

export const PopoverPortal = ({ container, ...props }: PopoverPortalProps) => {
  const themeContainer = useThemeContainer();

  return (
    <PopoverPrimitive.Portal
      {...props}
      container={
        isUndefined(container) ? (themeContainer ?? undefined) : container
      }
    />
  );
};

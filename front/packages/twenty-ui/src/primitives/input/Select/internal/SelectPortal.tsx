import { Select as SelectPrimitive } from '@base-ui/react/select';
import { isUndefined } from '@sniptt/guards';

import { useThemeContainer } from '@ui/theme';

import { type SelectPortalProps } from '../types/SelectPortalProps';

export const SelectPortal = ({ container, ...props }: SelectPortalProps) => {
  const themeContainer = useThemeContainer();

  return (
    <SelectPrimitive.Portal
      {...props}
      container={
        isUndefined(container) ? (themeContainer ?? undefined) : container
      }
    />
  );
};

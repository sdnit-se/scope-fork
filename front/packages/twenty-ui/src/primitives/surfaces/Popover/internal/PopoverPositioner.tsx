import { Popover as PopoverPrimitive } from '@base-ui/react/popover';

import { mergeClassNames } from '@ui/utilities/internal/mergeClassNames';

import styles from '../Popover.module.scss';
import { type PopoverPositionerProps } from '../types/PopoverPositionerProps';

export const PopoverPositioner = ({
  className,
  sideOffset = 8,
  ...props
}: PopoverPositionerProps) => {
  return (
    <PopoverPrimitive.Positioner
      sideOffset={sideOffset}
      {...props}
      className={mergeClassNames(styles.positioner, className)}
    />
  );
};

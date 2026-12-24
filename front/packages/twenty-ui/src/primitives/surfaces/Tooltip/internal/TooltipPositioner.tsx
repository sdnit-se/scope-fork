import { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip';

import { mergeClassNames } from '@ui/utilities/internal/mergeClassNames';

import styles from '../Tooltip.module.scss';
import { type TooltipPositionerProps } from '../types/TooltipPositionerProps';

export const TooltipPositioner = ({
  className,
  ...props
}: TooltipPositionerProps) => {
  return (
    <TooltipPrimitive.Positioner
      {...props}
      className={mergeClassNames(styles.positioner, className)}
    />
  );
};

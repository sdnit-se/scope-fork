import { Select as SelectPrimitive } from '@base-ui/react/select';

import { mergeClassNames } from '@ui/utilities/internal/mergeClassNames';

import styles from '../Select.module.scss';
import { type SelectPositionerProps } from '../types/SelectPositionerProps';

export const SelectPositioner = ({
  className,
  ...props
}: SelectPositionerProps) => {
  return (
    <SelectPrimitive.Positioner
      {...props}
      className={mergeClassNames(styles.positioner, className)}
    />
  );
};

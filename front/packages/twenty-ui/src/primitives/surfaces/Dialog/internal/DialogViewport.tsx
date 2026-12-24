import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';

import { mergeClassNames } from '@ui/utilities/internal/mergeClassNames';

import styles from '@ui/primitives/surfaces/internal/Dialog.module.scss';
import { type DialogViewportProps } from '../types/DialogViewportProps';

export const DialogViewport = ({
  className,
  ...props
}: DialogViewportProps) => {
  return (
    <DialogPrimitive.Viewport
      {...props}
      className={mergeClassNames(styles.viewport, className)}
    />
  );
};

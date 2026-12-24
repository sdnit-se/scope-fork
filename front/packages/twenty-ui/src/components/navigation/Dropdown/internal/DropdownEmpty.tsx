import { clsx } from 'clsx';
import { type ComponentPropsWithRef } from 'react';

import { Text } from '@ui/primitives/typography/Text/Text';

import styles from '../Dropdown.module.scss';

export const DropdownEmpty = ({
  color: nativeColor,
  className,
  ...props
}: ComponentPropsWithRef<'div'>) => (
  <Text
    {...props}
    render={<div color={nativeColor} />}
    size="sm"
    color="secondary"
    role="status"
    aria-live="polite"
    className={clsx(styles.status, className)}
  />
);

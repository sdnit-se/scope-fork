import { useRender } from '@base-ui/react/use-render';
import { clsx } from 'clsx';
import { createPortal } from 'react-dom';

import { useThemeContainer } from '@ui/theme';
import { isDefined } from '@ui/utilities/utils/isDefined';

import styles from './Toaster.module.scss';
import { ToasterItems } from './internal/ToasterItems';
import { ToasterLifecycleEffect } from './internal/ToasterLifecycleEffect';
import { type ToasterProps } from './types/ToasterProps';
import { doNotTranslate } from '@ui/utilities/internal/doNotTranslate';

export const Toaster = ({
  container,
  getToastProps,
  className,
  render,
  ref,
  ...props
}: ToasterProps) => {
  const themeContainer = useThemeContainer();
  const target =
    container === undefined
      ? (themeContainer ??
        (typeof document === 'undefined' ? null : document.body))
      : container;

  const element = useRender({
    render,
    ref,
    props: {
      role: 'region',
      'aria-label': doNotTranslate('Notifications'),
      ...props,
      className: clsx(styles.root, className),
      children: (
        <>
          <ToasterLifecycleEffect />
          <ToasterItems getToastProps={getToastProps} />
        </>
      ),
    },
  });

  return isDefined(target) ? createPortal(element, target) : null;
};

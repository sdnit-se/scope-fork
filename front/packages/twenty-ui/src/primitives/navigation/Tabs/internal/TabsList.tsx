import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';

import { mergeClassNames } from '@ui/utilities/internal/mergeClassNames';

import styles from '../../internal/tab/Tab.module.scss';
import { type TabsListProps } from '../types/TabsListProps';
import { focusNextEnabledTab } from './focusNextEnabledTab';

export const TabsList = ({
  className,
  onKeyDown,
  loopFocus = true,
  ...props
}: TabsListProps) => {
  const handleKeyDown: TabsListProps['onKeyDown'] = (event) => {
    onKeyDown?.(event);

    if (event.defaultPrevented) {
      event.preventBaseUIHandler();
      return;
    }

    if (event.baseUIHandlerPrevented) {
      return;
    }

    focusNextEnabledTab({ event, loopFocus });
  };

  return (
    <TabsPrimitive.List
      {...props}
      loopFocus={loopFocus}
      onKeyDown={handleKeyDown}
      className={mergeClassNames(styles.list, className)}
    />
  );
};

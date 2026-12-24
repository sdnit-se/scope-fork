import { useAtomValue } from 'jotai';

import { useCloseCommandMenu } from '@/command-menu-item/hooks/useCloseCommandMenu';
import { pressedState, usePressed } from '@/command-menu-item/pressed';
import { ContextStoreComponentInstanceContext } from '@/context-store/states/contexts/ContextStoreComponentInstanceContext';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';
import { type Button } from '~/areas/area';
import { word } from '~/areas/word';

/** What shows and presses a button where it stands. */
export const useButton = ({ name, label, text, keys }: Button) => {
  const press = usePressed();
  const page = useAvailableComponentInstanceIdOrThrow(
    ContextStoreComponentInstanceContext,
  );
  // What a button opens takes the place of the list, or closes it itself.
  const { closeCommandMenu } = useCloseCommandMenu({
    closeSidePanelOnCommandMenuListExecution: false,
  });

  return {
    label: word(label),
    text: text && word(text),
    keys: keys?.map((held) => held.join('')),
    isAtWork: useAtomValue(pressedState).has(name),
    press: () => {
      closeCommandMenu();
      press(name, page);
    },
  };
};

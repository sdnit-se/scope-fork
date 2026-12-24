import { type PropsWithChildren } from 'react';

import {
  CommandMenuContext,
  type CommandMenuContextType,
} from '@/command-menu-item/contexts/CommandMenuContext';
import { CommandMenuItemContainerType } from '@/command-menu-item/types/CommandMenuItemContainerType';
import { buttonsFor } from '~/areas/buttons';

export const CommandMenuContextProviderContent = ({
  children,
  ...around
}: PropsWithChildren<Omit<CommandMenuContextType, 'buttons'>>) => {
  const { commandMenuContextApi: here, containerType } = around;

  return (
    <CommandMenuContext.Provider
      value={{
        ...around,
        // The list that Ctrl+K opens stands in the panel, and is about the page beside it.
        buttons: buttonsFor({
          ...here,
          isInSidePanel:
            here.isInSidePanel &&
            containerType !== CommandMenuItemContainerType.CommandMenuList,
        }),
      }}
    >
      {children}
    </CommandMenuContext.Provider>
  );
};

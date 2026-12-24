import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { Provider } from 'jotai';
import { type PropsWithChildren } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from 'twenty-ui/components/feedback';

import { CommandMenuComponentInstanceContext } from '@/command-menu/states/contexts/CommandMenuComponentInstanceContext';
import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { ContextStoreComponentInstanceContext } from '@/context-store/states/contexts/ContextStoreComponentInstanceContext';
import { AppToaster } from '@/ui/feedback/toast/components/AppToaster';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';

const HERE = { instanceId: MAIN_CONTEXT_STORE_INSTANCE_ID };

/** What stands around every page, for a test of one piece of it. `fill` gives the stores what the server would have said. */
export const Around = ({
  children,
  address = '/objects/companies',
}: PropsWithChildren<{ address?: string }>) => (
  <Provider store={jotaiStore}>
    <I18nProvider i18n={i18n}>
      <MemoryRouter initialEntries={[address]}>
        <ToastProvider>
          <ContextStoreComponentInstanceContext.Provider value={HERE}>
            <CommandMenuComponentInstanceContext.Provider value={HERE}>
              {children}
              <AppToaster />
            </CommandMenuComponentInstanceContext.Provider>
          </ContextStoreComponentInstanceContext.Provider>
        </ToastProvider>
      </MemoryRouter>
    </I18nProvider>
  </Provider>
);

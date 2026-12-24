import { StrictMode } from 'react';
import { Outlet } from 'react-router-dom';

import { SharedAppProviders } from '@/app/components/SharedAppProviders';
import { WorkspaceAppPageTitle } from '@/app/components/WorkspaceAppPageTitle';
import { ButtonKeysEffect } from '@/app/effect-components/ButtonKeysEffect';
import { InitializeQueryParamStateEffect } from '@/app/effect-components/InitializeQueryParamStateEffect';
import { PageChangeEffect } from '@/app/effect-components/PageChangeEffect';
import { CommandRunner } from '@/command-menu-item/engine-command/components/CommandRunner';
import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { ContextStoreComponentInstanceContext } from '@/context-store/states/contexts/ContextStoreComponentInstanceContext';
import { ErrorMessageEffect } from '@/error-handler/components/ErrorMessageEffect';
import { PromiseRejectionEffect } from '@/error-handler/components/PromiseRejectionEffect';
import { DialogManager } from '@/ui/feedback/dialog-manager/components/DialogManager';
import { DialogComponentInstanceContext } from '@/ui/feedback/dialog-manager/contexts/DialogComponentInstanceContext';
import { AppToaster } from '@/ui/feedback/toast/components/AppToaster';
import { UserThemeProviderEffect } from '@/workspace-member/effect-components/UserThemeProviderEffect';
import { UserUiScaleProviderEffect } from '@/workspace-member/effect-components/UserUiScaleProviderEffect';
import { UserContextProvider } from '@/users/components/UserContextProvider';

export const WorkspaceAppProviders = () => {
  return (
    <SharedAppProviders>
      <UserContextProvider>
        <UserThemeProviderEffect />
        <UserUiScaleProviderEffect />
        <ContextStoreComponentInstanceContext.Provider
          value={{ instanceId: MAIN_CONTEXT_STORE_INSTANCE_ID }}
        >
          <AppToaster />
          <ErrorMessageEffect />
          <DialogComponentInstanceContext.Provider
            value={{ instanceId: 'dialog-manager' }}
          >
            <DialogManager>
              <StrictMode>
                <PromiseRejectionEffect />
                <ButtonKeysEffect />
                <WorkspaceAppPageTitle />
                <Outlet />
                <CommandRunner />
              </StrictMode>
            </DialogManager>
          </DialogComponentInstanceContext.Provider>
        </ContextStoreComponentInstanceContext.Provider>
        <InitializeQueryParamStateEffect />
        <PageChangeEffect />
      </UserContextProvider>
    </SharedAppProviders>
  );
};

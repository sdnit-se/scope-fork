import { I18nActivationGate } from '@/app/components/I18nActivationGate';
import { WorkspaceApp } from '@/app/components/WorkspaceApp';
import { AppErrorBoundary } from '@/error-handler/components/AppErrorBoundary';
import { AppRootErrorFallback } from '@/error-handler/components/AppRootErrorFallback';
import '@/file/dropped';
import { languageOf, speak } from '@/localization/language';
import { ClickOutsideListenerContext } from '@/ui/utilities/pointer-event/contexts/ClickOutsideListenerContext';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { HelmetProvider } from '@dr.pogodin/react-helmet';
import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { Provider as JotaiProvider } from 'jotai';
import { ToastProvider } from 'twenty-ui/components/feedback';
import { IconsProvider } from 'twenty-ui/icon';
import { Entrance } from '~/areas/signin/Entrance';

// Until the server has said who it is, their browser says what they read.
void speak(languageOf(navigator.language));

export const App = () => {
  return (
    <JotaiProvider store={jotaiStore}>
      <AppErrorBoundary
        resetOnLocationChange={false}
        FallbackComponent={AppRootErrorFallback}
      >
        <I18nActivationGate>
          <I18nProvider i18n={i18n}>
            <ToastProvider>
              <IconsProvider>
                <HelmetProvider>
                  <ClickOutsideListenerContext.Provider
                    value={{ excludedClickOutsideId: undefined }}
                  >
                    <Entrance>
                      <WorkspaceApp />
                    </Entrance>
                  </ClickOutsideListenerContext.Provider>
                </HelmetProvider>
              </IconsProvider>
            </ToastProvider>
          </I18nProvider>
        </I18nActivationGate>
      </AppErrorBoundary>
    </JotaiProvider>
  );
};

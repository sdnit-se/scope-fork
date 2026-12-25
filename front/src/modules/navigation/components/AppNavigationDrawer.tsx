import { useIsSettingsPage } from '@/navigation/hooks/useIsSettingsPage';

import { MainNavigationDrawerContent } from '@/navigation/components/MainNavigationDrawerContent';
import { MainNavigationDrawerModeSwitcher } from '@/navigation/components/MainNavigationDrawerModeSwitcher';
import { NavigationDrawerHeader } from '@/navigation/components/NavigationDrawerHeader';
import { NavigationDrawerModeTransition } from '@/navigation/components/NavigationDrawerModeTransition';
import { SettingsNavigationDrawerContent } from '@/navigation/components/SettingsNavigationDrawerContent';
import { NavigationDrawer } from '@/ui/navigation/navigation-drawer/components/NavigationDrawer';
import { NavigationDrawerFixedContent } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerFixedContent';
import { isNavigationDrawerExpandedState } from '@/ui/navigation/states/isNavigationDrawerExpanded';
import { navigationDrawerExpandedMemorizedState } from '@/ui/navigation/states/navigationDrawerExpandedMemorizedState';
import { useStore } from 'jotai';
import { useEffect } from 'react';
import { useIsMobile } from 'twenty-ui/utilities';
import { SomethingWrong } from '~/areas/production/wrong';

export type AppNavigationDrawerProps = {
  className?: string;
};

export const AppNavigationDrawer = ({
  className,
}: AppNavigationDrawerProps) => {
  const isMobile = useIsMobile();
  const isSettingsPage = useIsSettingsPage();
  const store = useStore();

  // However somebody on a phone leaves the settings, their list goes back to how it was, or it would lie over the page of settings that the next
  // link leads to.
  useEffect(() => {
    if (!isMobile || !isSettingsPage) return;

    return () =>
      store.set(
        isNavigationDrawerExpandedState.atom,
        store.get(navigationDrawerExpandedMemorizedState.atom),
      );
  }, [isMobile, isSettingsPage, store]);

  // The main navigation is the home page on mobile, not a drawer.
  if (isMobile && !isSettingsPage) {
    return null;
  }

  return (
    <NavigationDrawer className={className} header={<NavigationDrawerHeader />}>
      {/* Mobile switches modes from the bottom navigation bar instead. */}
      {!isMobile && (
        <NavigationDrawerFixedContent>
          <MainNavigationDrawerModeSwitcher />
        </NavigationDrawerFixedContent>
      )}

      <NavigationDrawerModeTransition>
        {isSettingsPage ? (
          <SettingsNavigationDrawerContent />
        ) : (
          <MainNavigationDrawerContent />
        )}
      </NavigationDrawerModeTransition>
      <NavigationDrawerFixedContent>
        <SomethingWrong />
      </NavigationDrawerFixedContent>
    </NavigationDrawer>
  );
};

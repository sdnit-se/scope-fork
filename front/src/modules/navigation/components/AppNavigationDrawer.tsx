import { useIsSettingsPage } from '@/navigation/hooks/useIsSettingsPage';

import { MainNavigationDrawerContent } from '@/navigation/components/MainNavigationDrawerContent';
import { MainNavigationDrawerModeSwitcher } from '@/navigation/components/MainNavigationDrawerModeSwitcher';
import { NavigationDrawerHeader } from '@/navigation/components/NavigationDrawerHeader';
import { NavigationDrawerModeTransition } from '@/navigation/components/NavigationDrawerModeTransition';
import { SettingsNavigationDrawerContent } from '@/navigation/components/SettingsNavigationDrawerContent';
import { NavigationDrawer } from '@/ui/navigation/navigation-drawer/components/NavigationDrawer';
import { NavigationDrawerFixedContent } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerFixedContent';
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

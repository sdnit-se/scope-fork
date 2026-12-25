import { useIsSettingsPage } from '@/navigation/hooks/useIsSettingsPage';
import {
  type NavigationDrawerActiveTab,
  NAVIGATION_DRAWER_TABS,
} from '@/ui/navigation/states/navigationDrawerTabs';

export const useActiveNavigationDrawerMode = (): NavigationDrawerActiveTab => {
  const isSettingsPage = useIsSettingsPage();

  if (isSettingsPage) {
    return NAVIGATION_DRAWER_TABS.SETTINGS;
  }

  return NAVIGATION_DRAWER_TABS.NAVIGATION_MENU;
};

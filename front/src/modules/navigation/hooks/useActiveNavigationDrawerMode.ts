import { useIsSettingsDrawer } from '@/navigation/hooks/useIsSettingsDrawer';
import {
  type NavigationDrawerActiveTab,
  NAVIGATION_DRAWER_TABS,
} from '@/ui/navigation/states/navigationDrawerTabs';

export const useActiveNavigationDrawerMode = (): NavigationDrawerActiveTab => {
  const isSettingsDrawer = useIsSettingsDrawer();

  if (isSettingsDrawer) {
    return NAVIGATION_DRAWER_TABS.SETTINGS;
  }

  return NAVIGATION_DRAWER_TABS.NAVIGATION_MENU;
};

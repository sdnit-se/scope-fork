import { NAVIGATION_DRAWER_MODE_ORDER } from '@/navigation/constants/NavigationDrawerModeOrder';
import { type NavigationDrawerModeTransitionDirection } from '@/navigation/types/NavigationDrawerModeTransitionDirection';
import { type NavigationDrawerActiveTab } from '@/ui/navigation/states/navigationDrawerTabs';

type GetNavigationDrawerModeTransitionDirectionParams = {
  previousNavigationDrawerMode: NavigationDrawerActiveTab;
  nextNavigationDrawerMode: NavigationDrawerActiveTab;
};

export const getNavigationDrawerModeTransitionDirection = ({
  previousNavigationDrawerMode,
  nextNavigationDrawerMode,
}: GetNavigationDrawerModeTransitionDirectionParams): NavigationDrawerModeTransitionDirection => {
  const isMovingForward =
    NAVIGATION_DRAWER_MODE_ORDER.indexOf(nextNavigationDrawerMode) >
    NAVIGATION_DRAWER_MODE_ORDER.indexOf(previousNavigationDrawerMode);

  return isMovingForward ? 1 : -1;
};

import { MemoryRouterAppNavigatorProvider } from '~/testing/components/MemoryRouterAppNavigatorProvider';
import { useActiveNavigationDrawerMode } from '@/navigation/hooks/useActiveNavigationDrawerMode';
import { useDefaultHomePagePath } from '@/navigation/hooks/useDefaultHomePagePath';
import { useSwitchNavigationDrawerMode } from '@/navigation/hooks/useSwitchNavigationDrawerMode';
import { isNavigationDrawerExpandedState } from '@/ui/navigation/states/isNavigationDrawerExpanded';
import { navigationDrawerActiveTabState } from '@/ui/navigation/states/navigationDrawerActiveTabState';
import { navigationDrawerExpandedMemorizedState } from '@/ui/navigation/states/navigationDrawerExpandedMemorizedState';
import { NAVIGATION_DRAWER_TABS } from '@/ui/navigation/states/navigationDrawerTabs';
import { navigationMemorizedUrlState } from '@/ui/navigation/states/navigationMemorizedUrlState';
import { useIsMobile } from 'twenty-ui/utilities';
import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { type ReactNode } from 'react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';

jest.mock('@/navigation/hooks/useDefaultHomePagePath');
jest.mock('twenty-ui/utilities', () => ({
  ...jest.requireActual('twenty-ui/utilities'),
  useIsMobile: jest.fn(),
}));

jest.mock('@/side-panel/hooks/useSidePanelMenu', () => ({
  useSidePanelMenu: () => ({ closeSidePanelMenu: jest.fn() }),
}));

const DEFAULT_HOME_PAGE_PATH = '/objects/companies';

const renderSwitchNavigationDrawerMode = ({
  pathname,
  memorizedUrl = '/objects/people',
  expandedMemorized = true,
}: {
  pathname: string;
  memorizedUrl?: string;
  expandedMemorized?: boolean;
}) => {
  const store = createStore();

  store.set(navigationMemorizedUrlState.atom, memorizedUrl);
  store.set(navigationDrawerExpandedMemorizedState.atom, expandedMemorized);
  store.set(isNavigationDrawerExpandedState.atom, true);

  const { result } = renderHook(
    () => ({
      ...useSwitchNavigationDrawerMode(),
      mode: useActiveNavigationDrawerMode(),
      location: useLocation(),
      navigate: useNavigate(),
    }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <Provider store={store}>
          <MemoryRouter initialEntries={[pathname]}>
            <MemoryRouterAppNavigatorProvider>
              {children}
            </MemoryRouterAppNavigatorProvider>
          </MemoryRouter>
        </Provider>
      ),
    },
  );

  return { result, store };
};

describe('useSwitchNavigationDrawerMode', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();

    jest.mocked(useDefaultHomePagePath).mockReturnValue({
      defaultHomePagePath: DEFAULT_HOME_PAGE_PATH,
    });
    jest.mocked(useIsMobile).mockReturnValue(false);
  });

  it('leaves settings for the memorized location and restores the mobile drawer', () => {
    jest.mocked(useIsMobile).mockReturnValue(true);
    const { result, store } = renderSwitchNavigationDrawerMode({
      pathname: '/settings/profile',
      expandedMemorized: false,
    });

    act(() =>
      result.current.switchNavigationDrawerMode(
        NAVIGATION_DRAWER_TABS.NAVIGATION_MENU,
      ),
    );

    expect(result.current.location.pathname).toBe('/objects/people');
    expect(store.get(isNavigationDrawerExpandedState.atom)).toBe(false);
    expect(store.get(navigationDrawerActiveTabState.atom)).toBe(
      NAVIGATION_DRAWER_TABS.NAVIGATION_MENU,
    );
  });

  it.each([false, true])(
    'preserves desktop sidebar expansion (%s) when opening settings and returning home',
    (isExpanded) => {
      const { result, store } = renderSwitchNavigationDrawerMode({
        pathname: '/objects/people',
      });
      act(() => store.set(isNavigationDrawerExpandedState.atom, isExpanded));

      act(() =>
        result.current.switchNavigationDrawerMode(
          NAVIGATION_DRAWER_TABS.SETTINGS,
        ),
      );

      expect(result.current.location.pathname).toBe('/settings/profile');
      expect(store.get(isNavigationDrawerExpandedState.atom)).toBe(isExpanded);

      act(() =>
        result.current.switchNavigationDrawerMode(
          NAVIGATION_DRAWER_TABS.NAVIGATION_MENU,
        ),
      );

      expect(result.current.location.pathname).toBe('/objects/people');
      expect(store.get(isNavigationDrawerExpandedState.atom)).toBe(isExpanded);
    },
  );

  it.each([false, true])(
    'keeps the latest desktop sidebar choice (%s) when leaving settings',
    (isExpanded) => {
      const { result, store } = renderSwitchNavigationDrawerMode({
        pathname: DEFAULT_HOME_PAGE_PATH,
      });
      act(() => store.set(isNavigationDrawerExpandedState.atom, !isExpanded));
      act(() =>
        result.current.switchNavigationDrawerMode(
          NAVIGATION_DRAWER_TABS.SETTINGS,
        ),
      );
      expect(result.current.location.pathname).toBe('/settings/profile');

      act(() => store.set(isNavigationDrawerExpandedState.atom, isExpanded));
      act(() =>
        result.current.switchNavigationDrawerMode(
          NAVIGATION_DRAWER_TABS.NAVIGATION_MENU,
        ),
      );

      expect(result.current.location.pathname).toBe(DEFAULT_HOME_PAGE_PATH);
      expect(store.get(isNavigationDrawerExpandedState.atom)).toBe(isExpanded);
    },
  );

  it('opens the settings drawer on mobile even when it was closed', () => {
    jest.mocked(useIsMobile).mockReturnValue(true);
    const { result, store } = renderSwitchNavigationDrawerMode({
      pathname: '/objects/people',
    });
    act(() => store.set(isNavigationDrawerExpandedState.atom, false));

    act(() =>
      result.current.switchNavigationDrawerMode(
        NAVIGATION_DRAWER_TABS.SETTINGS,
      ),
    );

    expect(result.current.location.pathname).toBe('/settings/profile');
    expect(store.get(isNavigationDrawerExpandedState.atom)).toBe(true);
  });

  it('opens settings and memorizes where it came from', () => {
    const { result, store } = renderSwitchNavigationDrawerMode({
      pathname: '/objects/people',
    });

    act(() =>
      result.current.switchNavigationDrawerMode(
        NAVIGATION_DRAWER_TABS.SETTINGS,
      ),
    );

    expect(result.current.location.pathname).toBe('/settings/profile');
    expect(store.get(navigationMemorizedUrlState.atom)).toBe('/objects/people');
    expect(store.get(navigationDrawerActiveTabState.atom)).toBe(
      NAVIGATION_DRAWER_TABS.NAVIGATION_MENU,
    );
  });

  it('leaves the list of settings with the page when somebody on a phone goes back', () => {
    jest.mocked(useIsMobile).mockReturnValue(true);
    const { result } = renderSwitchNavigationDrawerMode({
      pathname: '/objects/people',
    });
    const open = () =>
      act(() =>
        result.current.switchNavigationDrawerMode(
          NAVIGATION_DRAWER_TABS.SETTINGS,
        ),
      );

    open();
    expect(result.current.mode).toBe(NAVIGATION_DRAWER_TABS.SETTINGS);
    act(() => result.current.navigate(-1));
    expect(result.current.location.pathname).toBe('/objects/people');
    expect(result.current.mode).toBe(NAVIGATION_DRAWER_TABS.NAVIGATION_MENU);

    open();
    expect(result.current.location.pathname).toBe('/settings/profile');
  });

  it('stays put when settings is already open', () => {
    const { result } = renderSwitchNavigationDrawerMode({
      pathname: '/settings/experience',
    });

    act(() =>
      result.current.switchNavigationDrawerMode(
        NAVIGATION_DRAWER_TABS.SETTINGS,
      ),
    );

    expect(result.current.location.pathname).toBe('/settings/experience');
  });
});

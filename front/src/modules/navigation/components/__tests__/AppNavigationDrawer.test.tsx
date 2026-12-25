import { AppNavigationDrawer } from '@/navigation/components/AppNavigationDrawer';
import { useIsSettingsPage } from '@/navigation/hooks/useIsSettingsPage';
import { isNavigationDrawerExpandedState } from '@/ui/navigation/states/isNavigationDrawerExpanded';
import { navigationDrawerExpandedMemorizedState } from '@/ui/navigation/states/navigationDrawerExpandedMemorizedState';
import { useIsMobile } from 'twenty-ui/utilities';
import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { type ReactNode } from 'react';

jest.mock('@/navigation/hooks/useIsSettingsPage');
jest.mock('twenty-ui/utilities', () => ({
  ...jest.requireActual('twenty-ui/utilities'),
  useIsMobile: jest.fn(),
}));

jest.mock('@/navigation/components/MainNavigationDrawerContent', () => ({
  MainNavigationDrawerContent: () => <div>Main content</div>,
}));

jest.mock('@/navigation/components/MainNavigationDrawerModeSwitcher', () => ({
  MainNavigationDrawerModeSwitcher: () => (
    <button type="button">Navigation modes</button>
  ),
}));

jest.mock('@/navigation/components/SettingsNavigationDrawerContent', () => ({
  SettingsNavigationDrawerContent: () => <div>Settings content</div>,
}));

jest.mock('~/areas/production/wrong', () => ({
  SomethingWrong: () => <button type="button">Something is wrong</button>,
}));

jest.mock('@/navigation/components/NavigationDrawerModeTransition', () => ({
  NavigationDrawerModeTransition: ({ children }: { children: ReactNode }) => (
    <>{children}</>
  ),
}));

jest.mock(
  '@/ui/navigation/navigation-drawer/components/NavigationDrawer',
  () => ({
    NavigationDrawer: ({ children }: { children: ReactNode }) => (
      <aside>{children}</aside>
    ),
  }),
);

jest.mock(
  '@/ui/navigation/navigation-drawer/components/NavigationDrawerFixedContent',
  () => ({
    NavigationDrawerFixedContent: ({ children }: { children: ReactNode }) => (
      <>{children}</>
    ),
  }),
);

describe('AppNavigationDrawer', () => {
  beforeEach(() => {
    jest.mocked(useIsMobile).mockReturnValue(false);
    jest.mocked(useIsSettingsPage).mockReturnValue(false);
  });

  it('keeps the mode switcher mounted when the drawer content changes', () => {
    const { rerender } = render(<AppNavigationDrawer />);
    const modeSwitcher = screen.getByRole('button', {
      name: 'Navigation modes',
    });

    expect(screen.getByText('Main content')).toBeInTheDocument();

    jest.mocked(useIsSettingsPage).mockReturnValue(true);
    rerender(<AppNavigationDrawer />);

    expect(screen.getByText('Settings content')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Navigation modes' })).toBe(
      modeSwitcher,
    );
  });

  it('folds the list of settings when somebody on a phone leaves them, so that a link leads to a page and not to the list', () => {
    jest.mocked(useIsMobile).mockReturnValue(true);
    jest.mocked(useIsSettingsPage).mockReturnValue(true);
    const store = createStore();
    store.set(navigationDrawerExpandedMemorizedState.atom, false);
    store.set(isNavigationDrawerExpandedState.atom, true);
    const drawer = () => (
      <Provider store={store}>
        <AppNavigationDrawer />
      </Provider>
    );
    const { rerender } = render(drawer());
    expect(store.get(isNavigationDrawerExpandedState.atom)).toBe(true);

    jest.mocked(useIsSettingsPage).mockReturnValue(false);
    rerender(drawer());
    expect(store.get(isNavigationDrawerExpandedState.atom)).toBe(false);
  });

  it('leaves mode switching to the navigation bar on mobile', () => {
    jest.mocked(useIsMobile).mockReturnValue(true);
    jest.mocked(useIsSettingsPage).mockReturnValue(true);

    render(<AppNavigationDrawer />);

    expect(screen.getByText('Settings content')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Navigation modes' }),
    ).not.toBeInTheDocument();
  });
});

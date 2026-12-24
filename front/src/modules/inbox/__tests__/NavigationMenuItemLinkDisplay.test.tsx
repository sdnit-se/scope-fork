import { Provider, createStore } from 'jotai';
import { type ReactNode } from 'react';
import { act, render, screen } from '@testing-library/react';
import { NavigationMenuItemLinkDisplay } from '@/navigation-menu-item/display/link/components/NavigationMenuItemLinkDisplay';
import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { NavigationMenuItemType } from '~/generated-metadata/graphql';
import { inboxApi } from '@/inbox/inboxApi';

jest.mock(
  '@/navigation-menu-item/display/components/NavigationMenuItemIcon',
  () => ({ NavigationMenuItemIcon: () => null }),
);
jest.mock(
  '@/navigation-menu-item/display/hooks/useIdentifyActiveNavigationMenuItems',
  () => ({
    useIdentifyActiveNavigationMenuItems: () => ({
      activeNavigationMenuItemIds: [],
    }),
  }),
);
jest.mock(
  '@/ui/navigation/navigation-drawer/components/NavigationDrawerItem',
  () => ({
    NavigationDrawerItem: ({
      rightOptions,
      alwaysShowRightOptions,
    }: {
      rightOptions: ReactNode;
      alwaysShowRightOptions: boolean;
    }) => <div>{alwaysShowRightOptions && rightOptions}</div>,
  }),
);

it('shows a capped, persistent badge only on the inbox link outside layout editing', async () => {
  const store = createStore();
  const summary = jest
    .spyOn(inboxApi, 'summary')
    .mockResolvedValue({ unreadCount: 123 });
  const link = (path: string) => (
    <Provider store={store}>
      <NavigationMenuItemLinkDisplay
        item={{
          link: path,
          id: 'link',
          type: NavigationMenuItemType.LINK,
          createdAt: '',
          updatedAt: '',
          position: 1,
        }}
        isDragging={false}
        folderChildrenById={new Map()}
        folderCount={0}
        rightOptions={<span>Options</span>}
      />
    </Provider>
  );
  try {
    const { rerender } = render(link('/forms'));
    expect(summary).not.toHaveBeenCalled();
    rerender(link('/inbox'));
    expect(await screen.findByText('99+')).toBeInTheDocument();
    expect(screen.getByText('Options')).toBeInTheDocument();
    act(() =>
      store.set(isLayoutCustomizationModeEnabledState.getAtom(null), true),
    );
    expect(screen.queryByText('99+')).not.toBeInTheDocument();
    expect(summary).toHaveBeenCalledTimes(1);
  } finally {
    summary.mockRestore();
  }
});

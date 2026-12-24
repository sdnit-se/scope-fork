import { HelmetProvider } from '@dr.pogodin/react-helmet';
import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { act, render, screen } from '@testing-library/react/pure';
import { MemoryRouter } from 'react-router-dom';

import { usePageChangeEffectNavigateLocation } from '@/app/hooks/usePageChangeEffectNavigateLocation';
import { WorkspaceRouteObjectsContext } from '@/app/routing/components/WorkspaceRouteObjectsProvider';
import { WorkspaceRoutes } from '@/app/routing/components/WorkspaceRoutes';
import { createWorkspaceRouteObjects } from '@/app/routing/utils/createWorkspaceRouteObjects';
import { isWorkspaceLocationAvailableOnSurface } from '@/app/routing/utils/isWorkspaceLocationAvailableOnSurface';
import { currentUserState } from '@/auth/states/currentUserState';
import { currentUserWorkspaceState } from '@/auth/states/currentUserWorkspaceState';
import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { isCookieAuthActiveState } from '@/auth/states/isCookieAuthActiveState';
import { StandalonePageCommandMenu } from '@/command-menu-item/components/StandalonePageCommandMenu';
import { EMPTY_COMMAND_MENU_CONTEXT_API } from '@/command-menu-item/constants/EmptyCommandMenuContextApi';
import { CommandMenuContext } from '@/command-menu-item/contexts/CommandMenuContext';
import { CommandMenuContextProviderContent } from '@/command-menu-item/contexts/CommandMenuContextProviderContent';
import { CommandMenuItemRenderer } from '@/command-menu-item/display/components/CommandMenuItemRenderer';
import { CommandRunner } from '@/command-menu-item/engine-command/components/CommandRunner';
import { CommandMenuItemContainerType } from '@/command-menu-item/types/CommandMenuItemContainerType';
import { isMinimalMetadataReadyState } from '@/metadata-store/states/isMinimalMetadataReadyState';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { type PageLayoutWidget } from '@/page-layout/types/PageLayoutWidget';
import { WidgetContentRenderer } from '@/page-layout/widgets/components/WidgetContentRenderer';
import { SettingsNavigationDrawerItems } from '@/settings/components/SettingsNavigationDrawerItems';
import { type PermissionFlagType } from '~/generated-metadata/graphql';
import { getJestMetadataAndApolloMocksAndCommandMenuWrapper } from '~/testing/jest/getJestMetadataAndApolloMocksAndCommandMenuWrapper';
import {
  mockCurrentWorkspace,
  mockedUserData,
} from '~/testing/mock-data/users';
import { dynamicActivate } from '~/utils/i18n/dynamicActivate';

type Situation = {
  address: string;
  rights?: PermissionFlagType[];
  /** The kind of record on the screen, and those that are selected. */
  kind?: 'company' | 'person';
  selected?: string[];
};

/** Where the old program sends somebody who opens this address. */
const Guard = () => (
  <output>{usePageChangeEffectNavigateLocation() ?? 'stays'}</output>
);

/** Whether an address can be opened in the panel beside a list. */
export const opensBeside = (address: string) =>
  isWorkspaceLocationAvailableOnSurface(
    createWorkspaceRouteObjects({}),
    'side-panel',
    address,
  );

/** Shows, in Swedish, everything an area can add: a page, the menu of Settings, a block, and the buttons, both those of
 * a list and those above a page that stands by itself. */
export const show = async ({
  address,
  rights = [],
  kind = 'company',
  selected = [],
}: Situation) => {
  await dynamicActivate('sv-SE');

  const records = selected.map((id) => ({
    id,
    __typename: kind,
  }));
  const Metadata = getJestMetadataAndApolloMocksAndCommandMenuWrapper({
    apolloMocks: [],
    componentInstanceId: 'here',
    contextStoreCurrentObjectMetadataNameSingular: kind,
    contextStoreTargetedRecordsRule: {
      mode: 'selection',
      selectedRecordIds: selected,
    },
    onInitializeJotaiStore: (store) => {
      store.set(isCookieAuthActiveState.atom, true);
      store.set(isMinimalMetadataReadyState.atom, true);
      store.set(currentUserState.atom, mockedUserData);
      store.set(currentWorkspaceState.atom, mockCurrentWorkspace);
      store.set(currentUserWorkspaceState.atom, {
        permissionFlags: rights,
        twoFactorAuthenticationMethodSummary: [],
        objectsPermissions: [],
        isImpersonating: false,
      });
      for (const record of records) {
        store.set(recordStoreFamilyState.atomFamily(record.id), record);
      }
    },
  });

  document.body.replaceChildren();
  await act(async () => {
    render(
      <HelmetProvider>
        <I18nProvider i18n={i18n}>
          <MemoryRouter initialEntries={[address]}>
            <Metadata>
              <Guard />
              <SettingsNavigationDrawerItems />
              <header>
                <StandalonePageCommandMenu />
              </header>
              <WidgetContentRenderer
                widget={
                  {
                    type: 'pond.depth',
                    title: 'Djup',
                  } as unknown as PageLayoutWidget
                }
              />
              <CommandMenuContextProviderContent
                displayType="button"
                containerType={CommandMenuItemContainerType.IndexPageHeader}
                commandMenuContextApi={{
                  ...EMPTY_COMMAND_MENU_CONTEXT_API,
                  objectMetadataItem: { nameSingular: kind },
                  numberOfSelectedRecords: records.length,
                  selectedRecords: records,
                }}
                isInPreviewMode={false}
              >
                <CommandMenuContext.Consumer>
                  {({ commandMenuItems }) =>
                    commandMenuItems.map((item) => (
                      <div
                        key={item.id}
                        role="group"
                        aria-label={
                          item.isPinned ? 'above the list' : 'in the menu'
                        }
                      >
                        <CommandMenuItemRenderer item={item} />
                      </div>
                    ))
                  }
                </CommandMenuContext.Consumer>
              </CommandMenuContextProviderContent>
              <CommandRunner />
              <WorkspaceRouteObjectsContext.Provider
                value={createWorkspaceRouteObjects({})}
              >
                <WorkspaceRoutes />
              </WorkspaceRouteObjectsContext.Provider>
            </Metadata>
          </MemoryRouter>
        </I18nProvider>
      </HelmetProvider>,
    );
  });

  return screen;
};

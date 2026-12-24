import { HelmetProvider } from '@dr.pogodin/react-helmet';
import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { act, render, screen } from '@testing-library/react/pure';
import { Provider as JotaiProvider } from 'jotai';
import { MemoryRouter } from 'react-router-dom';
import { type Kind } from 'scope';
import { ToastProvider } from 'twenty-ui/components/feedback';

import { SharedAppProviders } from '@/app/components/SharedAppProviders';
import { usePageChangeEffectNavigateLocation } from '@/app/hooks/usePageChangeEffectNavigateLocation';
import { WorkspaceRouteObjectsContext } from '@/app/routing/components/WorkspaceRouteObjectsProvider';
import { WorkspaceRoutes } from '@/app/routing/components/WorkspaceRoutes';
import { createWorkspaceRouteObjects } from '@/app/routing/utils/createWorkspaceRouteObjects';
import { isWorkspaceLocationAvailableOnSurface } from '@/app/routing/utils/isWorkspaceLocationAvailableOnSurface';
import { StandalonePageCommandMenu } from '@/command-menu-item/components/StandalonePageCommandMenu';
import { EMPTY_COMMAND_MENU_CONTEXT_API } from '@/command-menu-item/constants/EmptyCommandMenuContextApi';
import { CommandMenuContext } from '@/command-menu-item/contexts/CommandMenuContext';
import { CommandMenuContextProviderContent } from '@/command-menu-item/contexts/CommandMenuContextProviderContent';
import { CommandMenuItemRenderer } from '@/command-menu-item/display/components/CommandMenuItemRenderer';
import { CommandRunner } from '@/command-menu-item/engine-command/components/CommandRunner';
import { CommandMenuItemContainerType } from '@/command-menu-item/types/CommandMenuItemContainerType';
import { CommandMenuComponentInstanceContext } from '@/command-menu/states/contexts/CommandMenuComponentInstanceContext';
import { ContextStoreComponentInstanceContext } from '@/context-store/states/contexts/ContextStoreComponentInstanceContext';
import { contextStoreCurrentObjectMetadataItemIdComponentState } from '@/context-store/states/contextStoreCurrentObjectMetadataItemIdComponentState';
import { contextStoreTargetedRecordsRuleComponentState } from '@/context-store/states/contextStoreTargetedRecordsRuleComponentState';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { Block } from '@/records/page/Block';
import { SettingsNavigationDrawerItems } from '@/settings/components/SettingsNavigationDrawerItems';
import { fill } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { KNOWN, mayChange } from '~/testing/known';
import { dynamicActivate } from '~/utils/i18n/dynamicActivate';

const KIND: Kind = {
  name: 'company',
  words: 'Companies',
  label: 'name',
  may: ['see'],
  fields: [],
};

type Situation = {
  address: string;
  /** Whether they may change settings. */
  admin?: boolean;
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
    createWorkspaceRouteObjects(),
    'side-panel',
    address,
  );

/** Shows, in Swedish, everything an area can add: a page, the menu of Settings, a block, and the buttons, both those of
 * a list and those above a page that stands by itself. */
export const show = async ({
  address,
  admin = false,
  kind = 'company',
  selected = [],
}: Situation) => {
  await dynamicActivate('sv-SE');

  const records = selected.map((id) => ({
    id,
    __typename: kind,
  }));
  resetJotaiStore();
  await fill(admin ? mayChange('setting') : KNOWN);
  const here = { instanceId: 'here' };
  jotaiStore.set(
    contextStoreCurrentObjectMetadataItemIdComponentState.atomFamily(here),
    kind,
  );
  jotaiStore.set(
    contextStoreTargetedRecordsRuleComponentState.atomFamily(here),
    { mode: 'selection', selectedRecordIds: selected },
  );
  for (const record of records) {
    jotaiStore.set(recordStoreFamilyState.atomFamily(record.id), record);
  }

  document.body.replaceChildren();
  await act(async () => {
    render(
      <HelmetProvider>
        <JotaiProvider store={jotaiStore}>
          <I18nProvider i18n={i18n}>
            <MemoryRouter initialEntries={[address]}>
              <ToastProvider>
                <SharedAppProviders>
                  <ContextStoreComponentInstanceContext.Provider value={here}>
                    <CommandMenuComponentInstanceContext.Provider value={here}>
                      <Guard />
                      <SettingsNavigationDrawerItems />
                      <header>
                        <StandalonePageCommandMenu />
                      </header>
                      <Block
                        block={{
                          id: 'depth',
                          type: 'pond.depth',
                          title: 'Djup',
                          of: 'karpar',
                        }}
                        kind={KIND}
                        row={{ id: '1', name: 'Tarn' }}
                        isAlone={false}
                      />
                      <CommandMenuContextProviderContent
                        displayType="button"
                        containerType={
                          CommandMenuItemContainerType.IndexPageHeader
                        }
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
                                  item.isPinned
                                    ? 'above the list'
                                    : 'in the menu'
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
                        value={createWorkspaceRouteObjects()}
                      >
                        <WorkspaceRoutes />
                      </WorkspaceRouteObjectsContext.Provider>
                    </CommandMenuComponentInstanceContext.Provider>
                  </ContextStoreComponentInstanceContext.Provider>
                </SharedAppProviders>
              </ToastProvider>
            </MemoryRouter>
          </I18nProvider>
        </JotaiProvider>
      </HelmetProvider>,
    );
  });

  return screen;
};

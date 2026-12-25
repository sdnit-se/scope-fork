import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'jotai';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { Refused, scope } from 'scope';
import { ContextStorePageType } from 'twenty-shared/types';
import { ToastProvider } from 'twenty-ui/components/feedback';

import { ButtonKeysEffect } from '@/app/effect-components/ButtonKeysEffect';
import { EMPTY_COMMAND_MENU_CONTEXT_API } from '@/command-menu-item/constants/EmptyCommandMenuContextApi';
import { CommandMenuContext } from '@/command-menu-item/contexts/CommandMenuContext';
import { CommandMenuContextProvider } from '@/command-menu-item/contexts/CommandMenuContextProvider';
import { CommandMenuItemRenderer } from '@/command-menu-item/display/components/CommandMenuItemRenderer';
import { CommandRunner } from '@/command-menu-item/engine-command/components/CommandRunner';
import { CommandMenuItemContainerType } from '@/command-menu-item/types/CommandMenuItemContainerType';
import { CommandMenuComponentInstanceContext } from '@/command-menu/states/contexts/CommandMenuComponentInstanceContext';
import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { ContextStoreComponentInstanceContext } from '@/context-store/states/contexts/ContextStoreComponentInstanceContext';
import { contextStoreCurrentObjectMetadataItemIdComponentState } from '@/context-store/states/contextStoreCurrentObjectMetadataItemIdComponentState';
import { contextStoreNumberOfSelectedRecordsComponentState } from '@/context-store/states/contextStoreNumberOfSelectedRecordsComponentState';
import { contextStoreTargetedRecordsRuleComponentState } from '@/context-store/states/contextStoreTargetedRecordsRuleComponentState';
import { lastVisitedViewPerObjectMetadataItemState } from '@/navigation/states/lastVisitedViewPerObjectMetadataItemState';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { kindsState } from '@/records/kinds';
import { fill } from '@/start/start';
import { AppToaster } from '@/ui/feedback/toast/components/AppToaster';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { aboveThePage, atThePointer, buttonsFor } from '~/areas/buttons';
import { KNOWN, mayChange } from '~/testing/known';

const HERE = { instanceId: MAIN_CONTEXT_STORE_INSTANCE_ID };
const TARN = '0a0b0c0d-0000-4000-800c-000000000007';

const Address = () => {
  const { pathname, search } = useLocation();

  return <output>{pathname + search}</output>;
};

/** The buttons above a list of companies in which these are selected. */
const show = (...selected: string[]) => {
  jotaiStore.set(
    contextStoreCurrentObjectMetadataItemIdComponentState.atomFamily(HERE),
    'company',
  );
  jotaiStore.set(
    contextStoreTargetedRecordsRuleComponentState.atomFamily(HERE),
    {
      mode: 'selection',
      selectedRecordIds: selected,
    },
  );
  jotaiStore.set(
    contextStoreNumberOfSelectedRecordsComponentState.atomFamily(HERE),
    selected.length,
  );
  for (const id of selected)
    jotaiStore.set(recordStoreFamilyState.atomFamily(id), {
      id,
      __typename: 'company',
    });
  render(
    <Provider store={jotaiStore}>
      <I18nProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/objects/companies']}>
          <ToastProvider>
            <AppToaster />
            <ContextStoreComponentInstanceContext.Provider value={HERE}>
              <CommandMenuComponentInstanceContext.Provider value={HERE}>
                <Address />
                <input aria-label="notes" />
                <ButtonKeysEffect />
                <CommandMenuContextProvider
                  displayType="button"
                  containerType={CommandMenuItemContainerType.IndexPageHeader}
                >
                  <CommandMenuContext.Consumer>
                    {({ buttons }) =>
                      buttons.map((button) => (
                        <CommandMenuItemRenderer
                          key={button.name}
                          button={button}
                        />
                      ))
                    }
                  </CommandMenuContext.Consumer>
                </CommandMenuContextProvider>
                <CommandRunner />
              </CommandMenuComponentInstanceContext.Provider>
            </ContextStoreComponentInstanceContext.Provider>
          </ToastProvider>
        </MemoryRouter>
      </I18nProvider>
    </Provider>,
  );
};
const names = (more: Partial<typeof EMPTY_COMMAND_MENU_CONTEXT_API> = {}) =>
  buttonsFor({ ...EMPTY_COMMAND_MENU_CONTEXT_API, ...more }).map(
    ({ name }) => name,
  );

beforeEach(async () => {
  resetJotaiStore();
  await fill(KNOWN);
});
afterEach(() => jest.restoreAllMocks());

it('goes to a list or to Settings with G and a letter', async () => {
  show();
  await userEvent.keyboard('gp');
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('/objects/people'),
  );
  await userEvent.keyboard('gs');
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('/settings/profile'),
  );
  // One letter alone goes nowhere.
  await userEvent.keyboard('c');
  expect(screen.getByRole('status')).toHaveTextContent('/settings/profile');
  // Whoever writes them has written them.
  await userEvent.type(screen.getByLabelText('notes'), 'gp');
  expect(screen.getByLabelText('notes')).toHaveValue('gp');
  expect(screen.getByRole('status')).toHaveTextContent('/settings/profile');
});

it('goes to the view of a list that somebody was in last, and names it', async () => {
  await fill({
    ...KNOWN,
    views: ['first', 'later'].map((id, place) => ({
      id,
      name: id,
      icon: null,
      looks: 'table',
      ask: { kind: 'person' },
      columns: [],
      groups: null,
      place,
      owner: null,
    })),
  });
  jotaiStore.set(lastVisitedViewPerObjectMetadataItemState.atom, {
    person: 'later',
  });
  show();
  await userEvent.keyboard('gp');
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent(
      '/objects/people?viewId=later',
    ),
  );
});

it('makes a favourite with ⇧F, and says why when it cannot', async () => {
  const change = jest.spyOn(scope, 'change').mockResolvedValue({} as never);
  show(TARN);

  // Nobody makes one by writing its letter.
  await userEvent.type(screen.getByLabelText('notes'), 'F');
  expect(change).not.toHaveBeenCalled();

  await act(async () => (document.activeElement as HTMLElement).blur());
  await userEvent.keyboard('{Shift>}F{/Shift}');
  await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
  expect(change.mock.calls[0][0]).toEqual([
    expect.objectContaining({
      kind: 'entry',
      set: expect.objectContaining({ target: TARN }),
    }),
  ]);

  const gone = await screen.findByRole('button', {
    name: 'Ta bort från favoriter',
  });
  change.mockRejectedValue(
    new Refused({ code: 'forbidden', sentence: 'You may not.' }),
  );
  await userEvent.click(gone);
  await screen.findByText('You may not.');
  // It is there again, and can be pressed once more.
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Ta bort från favoriter' }),
    ).toBeEnabled(),
  );
});

it('leads to the pages of Settings that somebody may open, and no others', async () => {
  const pages = () =>
    names().filter((name) => name.startsWith('menu.settings.'));
  expect(pages()).toContain('menu.settings.profile');
  expect(pages()).not.toContain('menu.settings.general');

  await fill(mayChange('setting'));
  expect(pages()).toContain('menu.settings.general');
});

it('offers what is done to a whole list only while nothing is selected in it', () => {
  const list = {
    pageType: ContextStorePageType.Index,
    objectMetadataItem: { nameSingular: 'company' },
  };
  expect(names(list)).toContain('sheets.export');
  expect(names(list)).not.toContain('sheets.export-selected');
  expect(names({ ...list, numberOfSelectedRecords: 1 })).toContain(
    'sheets.export-selected',
  );
  expect(names({ ...list, numberOfSelectedRecords: 1 })).not.toContain(
    'sheets.export',
  );
  // Among the settings there is neither a list nor a record.
  expect(
    names({ ...list, pageType: ContextStorePageType.Settings }),
  ).not.toContain('sheets.export');
});

it('stands above the page of a person in the order that people know, from the right, and deletes only from the menu', async () => {
  await fill(mayChange('deal', 'note', 'form'));
  const kind = jotaiStore.get(kindsState).find(({ name }) => name === 'person');
  const here = buttonsFor({
    ...EMPTY_COMMAND_MENU_CONTEXT_API,
    kind,
    pageType: ContextStorePageType.Record,
    numberOfSelectedRecords: 1,
    selectedRecords: [{ id: TARN, __typename: 'person' }],
  });
  expect(aboveThePage(here).map(({ name }) => name)).toEqual([
    'records.after',
    'records.before',
    'menu.favourite',
    'mail.write.person',
    'mail.log.person',
    'forms.of',
    'audience.stop',
    'deal.start',
  ]);
  const names = atThePointer(here).map(({ name }) => name);
  expect(names[0]).toBe('mail.write.person');
  expect(names).toContain('list.trash');
});

it('makes nothing new while records are selected', () => {
  const list = {
    kind: jotaiStore.get(kindsState).find(({ name }) => name === 'company'),
    pageType: ContextStorePageType.Index,
  };
  expect(names(list)).toContain('list.new');
  expect(names({ ...list, numberOfSelectedRecords: 1 })).not.toContain(
    'list.new',
  );
});

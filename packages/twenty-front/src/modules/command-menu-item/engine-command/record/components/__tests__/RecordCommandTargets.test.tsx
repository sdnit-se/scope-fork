import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'jotai';
import {
  FieldMetadataType,
  type RecordGqlOperationFilter,
  ViewFilterOperand,
} from 'twenty-shared/types';
import { ToastProvider } from 'twenty-ui/components/feedback';

import { CommandRunner } from '@/command-menu-item/engine-command/components/CommandRunner';
import { MergeRecordsFooter } from '@/object-record/record-merge/components/MergeRecordsFooter';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { headlessCommandContextApisState } from '@/command-menu-item/engine-command/states/headlessCommandContextApisState';
import { buildHeadlessCommandContextApi } from '@/command-menu-item/engine-command/utils/buildHeadlessCommandContextApi';
import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { contextStoreCurrentObjectMetadataItemIdComponentState } from '@/context-store/states/contextStoreCurrentObjectMetadataItemIdComponentState';
import { contextStoreCurrentViewIdComponentState } from '@/context-store/states/contextStoreCurrentViewIdComponentState';
import { contextStoreTargetedRecordsRuleComponentState } from '@/context-store/states/contextStoreTargetedRecordsRuleComponentState';
import { anyFieldFilterValueComponentState } from '@/object-record/record-filter/states/anyFieldFilterValueComponentState';
import { currentRecordFiltersComponentState } from '@/object-record/record-filter/states/currentRecordFiltersComponentState';
import { SidePanelAddToMessageListPage } from '@/side-panel/pages/add-to-message-list/components/SidePanelAddToMessageListPage';
import { SidePanelPageComponentInstanceContext } from '@/side-panel/states/contexts/SidePanelPageComponentInstanceContext';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { EngineComponentKey } from '~/generated-metadata/graphql';
import { getMockObjectMetadataItemOrThrow } from '~/testing/utils/getMockObjectMetadataItemOrThrow';
import { getTestEnrichedObjectMetadataItemsMock } from '~/testing/utils/getTestEnrichedObjectMetadataItemsMock';
import { setTestObjectMetadataItemsInMetadataStore } from '~/testing/utils/setTestObjectMetadataItemsInMetadataStore';

const mockTrigger = jest.fn().mockResolvedValue({});
const mockClose = jest.fn();
const mockMerge = jest.fn().mockResolvedValue({ id: 'merged' });

jest.mock('@/object-metadata/hooks/useApolloCoreClient', () => ({
  useApolloCoreClient: () => ({ query: async () => ({ data: {} }) }),
}));
jest.mock('@/object-record/hooks/useFindManyRecordsQuery', () => ({
  useFindManyRecordsQuery: () => ({}),
}));
jest.mock('@/object-record/hooks/useMergeManyRecords', () => ({
  useMergeManyRecords: () => ({ mergeManyRecords: mockMerge }),
}));
jest.mock('~/hooks/useNavigateApp', () => ({
  useNavigateApp: () => jest.fn(),
}));

jest.mock('@apollo/client/react', () => ({
  ...jest.requireActual('@apollo/client/react'),
  useMutation: () => [mockTrigger, { loading: false }],
}));
jest.mock('@/side-panel/hooks/useSidePanelMenu', () => ({
  useSidePanelMenu: () => ({
    navigateSidePanelMenu: jest
      .requireActual('@/side-panel/hooks/useNavigateSidePanel')
      .useNavigateSidePanel().navigateSidePanel,
    closeSidePanelMenu: mockClose,
  }),
}));
jest.mock('@/object-record/hooks/useCreateOneRecord', () => ({
  useCreateOneRecord: () => ({}),
}));
jest.mock('@/queue-job/hooks/useTrackedQueueJob', () => ({
  useTrackedQueueJob: () => ({}),
}));
jest.mock(
  '@/object-record/record-field/ui/form-types/components/FormSingleRecordPicker',
  () => ({
    FormSingleRecordPicker: ({
      onChange,
    }: {
      onChange: (id: string) => void;
    }) => <button onClick={() => onChange('destination')}>Choose list</button>,
  }),
);

const main = { instanceId: MAIN_CONTEXT_STORE_INSTANCE_ID };
const panel = { instanceId: 'panel' };
const mainIndex = { instanceId: 'people-view' };
const panelIndex = { instanceId: 'people-view-panel' };
const person = getMockObjectMetadataItemOrThrow('person');
const search = (index: typeof mainIndex, value: string) =>
  jotaiStore.set(anyFieldFilterValueComponentState.atomFamily(index), value);

const expectAdded = (personFilter: RecordGqlOperationFilter) =>
  expect(mockTrigger).toHaveBeenCalledWith({
    variables: { input: { messageListId: 'destination', personFilter } },
  });

const select = (context: typeof main, ...selectedRecordIds: string[]) =>
  jotaiStore.set(
    contextStoreTargetedRecordsRuleComponentState.atomFamily(context),
    { mode: 'selection', selectedRecordIds },
  );

beforeEach(() => {
  jest.clearAllMocks();
  resetJotaiStore();
  setTestObjectMetadataItemsInMetadataStore(
    jotaiStore,
    getTestEnrichedObjectMetadataItemsMock(),
  );
  for (const context of [main, panel]) {
    jotaiStore.set(
      contextStoreCurrentObjectMetadataItemIdComponentState.atomFamily(context),
      person.id,
    );
    jotaiStore.set(
      contextStoreCurrentViewIdComponentState.atomFamily(context),
      'view',
    );
  }
});

const runCommand = async (
  context: typeof main,
  engineComponentKey: EngineComponentKey,
) => {
  const command = buildHeadlessCommandContextApi({
    store: jotaiStore,
    contextStoreInstanceId: context.instanceId,
    isInSidePanel: true,
    engineComponentKey,
  });
  jotaiStore.set(
    headlessCommandContextApisState.atom,
    new Map([[engineComponentKey, command]]),
  );
  const { rerender } = render(<CommandRunner />, {
    wrapper: ({ children }) => (
      <Provider store={jotaiStore}>
        <I18nProvider i18n={i18n}>
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </Provider>
    ),
  });
  await waitFor(() =>
    expect(jotaiStore.get(sidePanelNavigationStackState.atom)).toHaveLength(1),
  );
  const [page] = jotaiStore.get(sidePanelNavigationStackState.atom);
  rerender(
    <SidePanelPageComponentInstanceContext.Provider
      value={{ instanceId: page.pageId }}
    >
      {engineComponentKey === EngineComponentKey.MERGE_MULTIPLE_RECORDS ? (
        <MergeRecordsFooter objectNameSingular="person" />
      ) : (
        <SidePanelAddToMessageListPage />
      )}
    </SidePanelPageComponentInstanceContext.Provider>,
  );
};

const openPicker = async (context = main, selection = false) => {
  const user = userEvent.setup();
  await runCommand(
    context,
    selection
      ? EngineComponentKey.ADD_TO_MESSAGE_LIST
      : EngineComponentKey.ADD_VIEW_TO_MESSAGE_LIST,
  );
  await user.click(screen.getByText('Choose list'));
  return () => user.click(screen.getByRole('button', { name: 'Add to List' }));
};

it.each(['tick', 'search', 'untick'])(
  'closes the picker on %s and refuses stale confirmation',
  async (change) => {
    if (change === 'untick') {
      select(main, 'one', 'two');
    }
    const confirm = await openPicker(main, change === 'untick');
    act(() => {
      if (change === 'search') {
        search(mainIndex, 'Quavela');
      } else {
        select(main, 'one');
      }
    });
    const closedBeforeClick = mockClose.mock.calls.length;
    await confirm();
    expect(mockTrigger).not.toHaveBeenCalled();
    expect(closedBeforeClick).toBe(1);
  },
);

it.each([
  { source: panel, index: panelIndex, other: mainIndex },
  { source: main, index: mainIndex, other: panelIndex },
])(
  'sends only the filter of $source.instanceId when both surfaces show the same view',
  async ({ source, index, other }) => {
    search(other, 'Quavela');
    jotaiStore.set(currentRecordFiltersComponentState.atomFamily(index), [
      {
        id: 'job',
        fieldMetadataId: person.fields.find(
          (field) => field.name === 'jobTitle',
        )!.id,
        type: FieldMetadataType.TEXT,
        operand: ViewFilterOperand.CONTAINS,
        value: 'Editor',
        displayValue: 'Editor',
        label: 'Job Title',
      },
    ]);
    const confirm = await openPicker(source);
    act(() => search(other, 'Zelmora'));
    await confirm();
    expectAdded({ jobTitle: { ilike: '%Editor%' } });
  },
);

it('sends the panel search when the main page has no search', async () => {
  search(panelIndex, 'Quavela');
  const confirm = await openPicker(panel);
  await confirm();
  expectAdded({
    or: expect.arrayContaining([{ jobTitle: { ilike: '%Quavela%' } }]),
  });
});

it('sends only the panel ticks', async () => {
  select(main, 'other');
  select(panel, 'one', 'two');
  const confirm = await openPicker(panel, true);
  await confirm();
  expectAdded({ id: { in: ['one', 'two'] } });
});

it.each([true, false])(
  'checks the previewed IDs on merge, selection changed = %s',
  async (changed) => {
    for (const id of ['one', 'two']) {
      jotaiStore.set(recordStoreFamilyState.atomFamily(id), {
        id,
        __typename: 'Person',
      });
    }
    select(main, 'one', 'two');
    await runCommand(main, EngineComponentKey.MERGE_MULTIPLE_RECORDS);
    if (changed) {
      act(() => select(main, 'one'));
    }
    await userEvent.click(screen.getByText('Merge'));
    if (changed) {
      expect(mockMerge).not.toHaveBeenCalled();
      expect(mockClose).toHaveBeenCalled();
    } else {
      expect(mockMerge).toHaveBeenCalledWith(
        expect.objectContaining({ recordIds: ['one', 'two'], preview: false }),
      );
    }
  },
);

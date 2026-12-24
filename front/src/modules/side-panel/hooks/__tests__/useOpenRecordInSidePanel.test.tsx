import { act, renderHook } from '@testing-library/react';
import { SidePanelPages } from 'twenty-shared/types';
import { IconDotsVertical } from 'twenty-ui/icon';

import { newRecordTitleCellToOpenState } from '@/object-record/record-title-cell/states/newRecordTitleCellToOpenState';
import { tabsOf } from '@/records/page/pages';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';
import { fill } from '@/start/start';
import { activeTabIdComponentState } from '@/ui/layout/tab-list/states/activeTabIdComponentState';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { Around } from '~/testing/Around';
import { KNOWN } from '~/testing/known';

jest.mock('@/app/routing/utils/isWorkspaceLocationAvailableOnSurface', () => ({
  isWorkspaceLocationAvailableOnSurface: () => true,
}));
const writesTitle = jest.fn();
jest.mock(
  '@/object-record/record-title-cell/hooks/useOpenNewRecordTitleCell',
  () => ({
    useOpenNewRecordTitleCell: () => ({ openNewRecordTitleCell: writesTitle }),
  }),
);
const goes = jest.fn();
jest.mock('~/hooks/useNavigateApp', () => ({ useNavigateApp: () => goes }));
let isMobile = false;
jest.mock('twenty-ui/utilities', () => ({
  ...jest.requireActual('twenty-ui/utilities'),
  useIsMobile: () => isMobile,
}));

type Asked = Parameters<
  ReturnType<typeof useOpenRecordInSidePanel>['openRecordInSidePanel']
>[0];
const KIM = { recordId: 'kim', objectNameSingular: 'person' };
const opens = (asked: Asked) => {
  const { result } = renderHook(useOpenRecordInSidePanel, { wrapper: Around });
  let id: string | null = null;
  act(() => {
    id = result.current.openRecordInSidePanel(asked);
  });

  return id;
};
const stack = () => jotaiStore.get(sidePanelNavigationStackState.atom);
/** A record that is open in the panel already. */
const isOpen = (pathname: string) =>
  jotaiStore.set(sidePanelNavigationStackState.atom, [
    {
      page: SidePanelPages.RoutedPage,
      pageTitle: 'Open already',
      pageIcon: IconDotsVertical,
      pageId: 'there',
      routedLocation: {
        pathname,
        search: '',
        hash: '',
        state: null,
        key: 'there',
      },
    },
  ]);

beforeEach(async () => {
  jest.clearAllMocks();
  isMobile = false;
  resetJotaiStore();
  await fill(KNOWN);
});

it('opens the page of a record beside the list, on the tab that was asked for', () => {
  const id = opens({ ...KIM, tab: 'emails' });

  expect(stack()).toMatchObject([
    {
      page: SidePanelPages.RoutedPage,
      pageId: id,
      routedLocation: { pathname: '/object/person/kim', hash: '#emails' },
    },
  ]);
  expect(writesTitle).not.toHaveBeenCalled();
});

it('begins with the name of one that is new', () => {
  opens({ ...KIM, isNewRecord: true });

  expect(stack()[0].pageTitle).toBe('Ny Personer');
  expect(writesTitle).toHaveBeenCalledWith({
    recordId: 'kim',
    fieldName: 'name',
  });
});

it('only changes the tab of a record that is open already', () => {
  isOpen('/object/person/kim');

  expect(opens({ ...KIM, tab: 'emails' })).toBe('there');
  expect(stack()).toMatchObject([
    { pageId: 'there', routedLocation: { hash: '#emails' } },
  ]);
});

it('takes no record of another kind for it, whatever their ids', () => {
  isOpen('/object/company/kim');
  opens(KIM);

  expect(stack().map(({ routedLocation }) => routedLocation?.pathname)).toEqual(
    ['/object/company/kim', '/object/person/kim'],
  );
});

it('goes to the page itself on a phone, with the tab and the name to write', () => {
  isMobile = true;
  opens({ ...KIM, tab: 'emails', isNewRecord: true });

  expect(goes.mock.calls[0][1]).toEqual({
    objectNameSingular: 'person',
    objectRecordId: 'kim',
  });
  expect(stack()).toEqual([]);
  expect(
    jotaiStore.get(
      activeTabIdComponentState.atomFamily({
        instanceId: tabsOf('person', 'kim'),
      }),
    ),
  ).toBe('emails');
  expect(jotaiStore.get(newRecordTitleCellToOpenState.atom)).toEqual({
    recordId: 'kim',
    fieldName: 'name',
  });
});

import { act, renderHook } from '@testing-library/react';
import { type PropsWithChildren } from 'react';
import { SidePanelPages } from 'twenty-shared/types';
import { IconDotsVertical } from 'twenty-ui/icon';

import { useNavigateToRecordPageFromSidePanel } from '@/side-panel/pages/record-page/hooks/useNavigateToRecordPageFromSidePanel';
import { SidePanelPageComponentInstanceContext } from '@/side-panel/states/contexts/SidePanelPageComponentInstanceContext';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { Around } from '~/testing/Around';

const goes = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => goes,
}));

const PANEL = { instanceId: 'panel' };
const widens = (objectNameSingular: string) => {
  const { result } = renderHook(useNavigateToRecordPageFromSidePanel, {
    wrapper: ({ children }: PropsWithChildren) => (
      <Around>
        <SidePanelPageComponentInstanceContext.Provider value={PANEL}>
          {children}
        </SidePanelPageComponentInstanceContext.Provider>
      </Around>
    ),
  });
  act(() =>
    result.current.navigateToRecordPage({ objectNameSingular, recordId: '7' }),
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  resetJotaiStore();
});

it('moves the page as it is to the whole window, with its view and its tab', () => {
  jotaiStore.set(sidePanelNavigationStackState.atom, [
    {
      page: SidePanelPages.RoutedPage,
      pageTitle: 'Fjell Hull',
      pageIcon: IconDotsVertical,
      pageId: PANEL.instanceId,
      routedLocation: {
        pathname: '/object/company/7',
        search: '?viewId=mine',
        hash: '#files',
        state: null,
        key: 'seven',
      },
    },
  ]);
  widens('company');

  expect(goes).toHaveBeenCalledWith('/object/company/7?viewId=mine#files', {
    surface: 'main',
  });
});

it.each([
  ['company', '#timeline'],
  ['note', '#richText'],
  ['task', '#richText'],
])('opens a %s that has no page of its own there at %s', (kind, tab) => {
  widens(kind);
  expect(goes).toHaveBeenCalledWith(`/object/${kind}/7${tab}`, {
    surface: 'main',
  });
});

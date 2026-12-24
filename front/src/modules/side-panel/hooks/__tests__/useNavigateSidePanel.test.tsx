import { act, renderHook } from '@testing-library/react';
import { SidePanelPages } from 'twenty-shared/types';
import { IconSearch } from 'twenty-ui/icon';

import { useNavigateSidePanel } from '@/side-panel/hooks/useNavigateSidePanel';
import { isSidePanelOpenedState } from '@/side-panel/states/isSidePanelOpenedState';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { Around } from '~/testing/Around';

const page = (pageId: string) => ({
  page: SidePanelPages.SearchRecords as const,
  pageTitle: 'Search',
  pageIcon: IconSearch,
  pageId,
});
const stack = () =>
  jotaiStore
    .get(sidePanelNavigationStackState.atom)
    .map(({ pageId }) => pageId);

it('opens the panel, lays a page on those that are there, or begins again', () => {
  resetJotaiStore();
  const { result } = renderHook(useNavigateSidePanel, { wrapper: Around });
  const go = result.current.navigateSidePanel;

  act(() => void go(page('one')));
  expect(jotaiStore.get(isSidePanelOpenedState.atom)).toBe(true);
  act(() => void go(page('two')));
  expect(stack()).toEqual(['one', 'two']);

  act(() => void go({ ...page('three'), resetNavigationStack: true }));
  expect(stack()).toEqual(['three']);
});

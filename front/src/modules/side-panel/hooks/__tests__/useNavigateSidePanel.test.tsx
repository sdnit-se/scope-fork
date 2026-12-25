import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { SidePanelPages } from 'twenty-shared/types';
import { IconSearch } from 'twenty-ui/icon';

import { SidePanelTopBarInputFocusEffect } from '@/side-panel/components/SidePanelTopBarInputFocusEffect';
import { useNavigateSidePanel } from '@/side-panel/hooks/useNavigateSidePanel';
import { useOpenRecordsSearchPageInSidePanel } from '@/side-panel/hooks/useOpenRecordsSearchPageInSidePanel';
import { isSidePanelOpenedState } from '@/side-panel/states/isSidePanelOpenedState';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';
import { sidePanelSearchState } from '@/side-panel/states/sidePanelSearchState';
import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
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

it('keeps what is looked for from the first letter on, also before the panel has come', async () => {
  const { result } = renderHook(useNavigateSidePanel, { wrapper: Around });
  act(() => void result.current.navigateSidePanel(page('four')));
  await userEvent.keyboard('Ber');
  render(<input autoFocus />);
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('Ber'));
  await userEvent.keyboard('it');
  expect(screen.getByRole('textbox')).toHaveValue('Berit');
});

it('has the box and no words when somebody opens the search again while it stands open', async () => {
  const Box = () => {
    const [words, setWords] = useAtomState(sidePanelSearchState);
    const inputRef = useRef<HTMLInputElement>(null);

    return (
      <>
        <input
          ref={inputRef}
          value={words}
          onChange={({ target }) => setWords(target.value)}
        />
        <SidePanelTopBarInputFocusEffect inputRef={inputRef} />
      </>
    );
  };
  const { result } = renderHook(useOpenRecordsSearchPageInSidePanel, {
    wrapper: Around,
  });
  act(() => void result.current.openRecordsSearchPage());
  render(<Box />, { wrapper: Around });
  await userEvent.keyboard('Kim');
  expect(screen.getByRole('textbox')).toHaveValue('Kim');

  await userEvent.click(document.body);
  act(() => void result.current.openRecordsSearchPage());
  await userEvent.keyboard('Berit');
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('Berit'));
});

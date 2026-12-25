import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { SidePanelPages } from 'twenty-shared/types';
import { IconSearch } from 'twenty-ui/icon';

import { SidePanelTopBarInputFocusEffect } from '@/side-panel/components/SidePanelTopBarInputFocusEffect';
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

it('keeps what is looked for from the first letter on, also before the panel has come', async () => {
  const { result } = renderHook(useNavigateSidePanel, { wrapper: Around });
  act(() => void result.current.navigateSidePanel(page('four')));
  await userEvent.keyboard('Ber');
  render(<input autoFocus />);
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('Ber'));
  await userEvent.keyboard('it');
  expect(screen.getByRole('textbox')).toHaveValue('Berit');
});

it('looks for what is typed also when the search stood open already', async () => {
  const Box = () => {
    const inputRef = useRef<HTMLInputElement>(null);

    return (
      <>
        <input ref={inputRef} />
        <SidePanelTopBarInputFocusEffect inputRef={inputRef} />
      </>
    );
  };
  const { result } = renderHook(useNavigateSidePanel, { wrapper: Around });
  const open = (pageId: string) =>
    act(
      () =>
        void result.current.navigateSidePanel({
          ...page(pageId),
          resetNavigationStack: true,
        }),
    );
  open('five');
  render(<Box />, { wrapper: Around });
  await userEvent.keyboard('Kim');
  expect(screen.getByRole('textbox')).toHaveValue('Kim');

  await userEvent.click(document.body);
  open('six');
  await userEvent.keyboard('Berit');
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('Berit'));
});

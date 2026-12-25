import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SidePanelTopBar } from '@/side-panel/components/SidePanelTopBar';
import { SIDE_PANEL_FOCUS_ID } from '@/side-panel/constants/SidePanelFocusId';
import { useOpenRecordsSearchPageInSidePanel } from '@/side-panel/hooks/useOpenRecordsSearchPageInSidePanel';
import { sidePanelSearchObjectFilterState } from '@/side-panel/states/sidePanelSearchObjectFilterState';
import { sidePanelSearchState } from '@/side-panel/states/sidePanelSearchState';
import { fill } from '@/start/start';
import { focusStackState } from '@/ui/utilities/focus/states/focusStackState';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { Around } from '~/testing/Around';
import { KNOWN } from '~/testing/known';

const Panel = () => {
  const { openRecordsSearchPage } = useOpenRecordsSearchPageInSidePanel();

  return (
    <>
      <button onClick={openRecordsSearchPage}>Look for somebody</button>
      <SidePanelTopBar />
    </>
  );
};

const box = () => screen.getByTestId(SIDE_PANEL_FOCUS_ID);
const press = (name: string) =>
  userEvent.click(screen.getByRole('button', { name }));

beforeEach(async () => {
  resetJotaiStore();
  await fill({ ...KNOWN, me: { ...KNOWN.me, language: 'en' } });
  render(<Panel />, { wrapper: Around });
  await press('Look for somebody');
});

it('takes the words after a kind of record was chosen, without another press on the box', async () => {
  await press('Filter by object type');
  await userEvent.click(await screen.findByText('Companies'));
  await waitFor(() => expect(box()).toHaveFocus());
  await userEvent.keyboard('berg');

  expect(jotaiStore.get(sidePanelSearchState.atom)).toBe('berg');
  expect(jotaiStore.get(sidePanelSearchObjectFilterState.atom)).toBe('company');
  expect(jotaiStore.get(focusStackState.atom).at(-1)?.focusId).toBe(
    SIDE_PANEL_FOCUS_ID,
  );
});

it('begins again with an empty box for the next customer', async () => {
  await waitFor(() => expect(box()).toHaveFocus());
  await userEvent.keyboard('acme');
  act(() => jotaiStore.set(sidePanelSearchObjectFilterState.atom, 'company'));
  await press('Look for somebody');
  await waitFor(() => expect(box()).toHaveFocus());
  await userEvent.keyboard('berg');

  await waitFor(() => expect(box()).toHaveValue('berg'));
  expect(jotaiStore.get(sidePanelSearchObjectFilterState.atom)).toBeNull();
});

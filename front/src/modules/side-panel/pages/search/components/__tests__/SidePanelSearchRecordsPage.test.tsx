import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { scope } from 'scope';

import { SIDE_PANEL_FOCUS_ID } from '@/side-panel/constants/SidePanelFocusId';
import { SidePanelSearchRecordsPage } from '@/side-panel/pages/search/components/SidePanelSearchRecordsPage';
import { sidePanelSearchState } from '@/side-panel/states/sidePanelSearchState';
import { fill } from '@/start/start';
import { focusStackState } from '@/ui/utilities/focus/states/focusStackState';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { DEFAULT_GLOBAL_HOTKEYS_CONFIG } from '@/ui/utilities/hotkey/constants/DefaultGlobalHotkeysConfig';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { Around } from '~/testing/Around';
import { KNOWN } from '~/testing/known';

const Address = () => <output>{useLocation().pathname}</output>;

beforeEach(async () => {
  resetJotaiStore();
  await fill(KNOWN);
  jotaiStore.set(focusStackState.atom, [
    {
      focusId: SIDE_PANEL_FOCUS_ID,
      componentInstance: {
        componentType: FocusComponentType.SIDE_PANEL,
        componentInstanceId: SIDE_PANEL_FOCUS_ID,
      },
      globalHotkeysConfig: DEFAULT_GLOBAL_HOTKEYS_CONFIG,
    },
  ]);
});
afterEach(() => jest.restoreAllMocks());

it('opens who was looked for with an Enter that comes before the answer, and not who stood there first', async () => {
  jest.spyOn(scope, 'call').mockImplementation(
    async (asks: unknown) =>
      ({
        answers: (asks as unknown[]).map((_, at) => ({
          rows: at === 0 ? [{ id: 'latest', name: 'Fjordbyn' }] : [],
        })),
      }) as never,
  );
  let answer = () => {};
  jest.spyOn(scope, 'act').mockImplementation((async () => {
    await new Promise<void>((go) => (answer = go));

    return {
      answer: { hits: [{ id: 'meant', kind: 'company', name: 'Åre Fjäll' }] },
    };
  }) as never);
  render(
    <>
      <SidePanelSearchRecordsPage />
      <Address />
    </>,
    { wrapper: Around },
  );
  await screen.findByRole('button', { name: /Fjordbyn/ });
  act(() => jotaiStore.set(sidePanelSearchState.atom, 'åre'));
  await userEvent.keyboard('{Enter}');
  expect(screen.getByRole('status')).toHaveTextContent('/objects/companies');

  await waitFor(() => {
    answer();
    expect(screen.getByRole('status')).toHaveTextContent('/object/company/meant');
  });
});

it('says that Scope cannot be reached, and neither shows nor opens what stood there for other words', async () => {
  jest.spyOn(scope, 'call').mockImplementation(
    async (asks: unknown) =>
      ({
        answers: (asks as unknown[]).map((_, at) => ({
          rows: at === 0 ? [{ id: 'latest', name: 'Fjordbyn' }] : [],
        })),
      }) as never,
  );
  let isAway = true;
  jest.spyOn(scope, 'act').mockImplementation((async () => {
    if (isAway) throw new TypeError('Failed to fetch');

    return {
      answer: { hits: [{ id: 'meant', kind: 'company', name: 'Åre Fjäll' }] },
    };
  }) as never);
  render(
    <>
      <SidePanelSearchRecordsPage />
      <Address />
    </>,
    { wrapper: Around },
  );
  await screen.findByRole('button', { name: /Fjordbyn/ });
  act(() => jotaiStore.set(sidePanelSearchState.atom, 'åre'));
  await userEvent.keyboard('{Enter}');
  expect(await screen.findByText(/Scope cannot be reached|Scope går inte att nå/)).toBeVisible();
  expect(screen.queryByText('Inga resultat hittades')).toBeNull();
  expect(screen.queryByRole('button', { name: /Fjordbyn/ })).toBeNull();
  await userEvent.keyboard('{Enter}');
  expect(screen.getByRole('status')).toHaveTextContent('/objects/companies');

  isAway = false;
  act(() => jotaiStore.set(sidePanelSearchState.atom, 'åre f'));
  expect(await screen.findByRole('button', { name: /Åre Fjäll/ })).toBeVisible();
});

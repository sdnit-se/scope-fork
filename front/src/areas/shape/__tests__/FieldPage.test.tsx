import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from '@dr.pogodin/react-helmet';
import { Route, Routes } from 'react-router-dom';
import { scope } from 'scope';

import { around } from '@/records/__tests__/cell';
import FieldPage from '~/areas/shape/FieldPage';

afterEach(() => jest.restoreAllMocks());

it('saves the name of a field that takes any words without giving it a list of choices', async () => {
  const kind = { id: 'k', name: 'company', words: 'Companies', label: 'name' };
  const field = { id: 'f', kind: 'company', name: 'numbers', words: 'Theirs', type: 'choices', choices: null, icon: null, description: null, links: null, shown: null, one: null, searched: null };
  const call = jest.spyOn(scope, 'call').mockImplementation((async (steps: { do: string; with: { kind?: string; trashed?: boolean } }[]) => ({
    answers: steps.map(({ with: { kind: of, trashed } }) => ({ rows: trashed ? [] : of === 'kind' ? [kind] : [field] })),
  })) as never);
  jest.spyOn(scope, 'watch').mockImplementation(((ask: () => Promise<unknown>, show: (answer: unknown) => void) => {
    void ask().then(show);
    return () => undefined;
  }) as never);
  globalThis.fetch = jest.fn(() => new Promise(() => {})) as typeof fetch;
  const { World } = around([]);
  render(
    <HelmetProvider>
      <Routes location="/settings/objects/companies/numbers">
        <Route path="/settings/objects/:kinds/:field" element={<FieldPage />} />
      </Routes>
    </HelmetProvider>,
    { wrapper: World },
  );
  await userEvent.type(await screen.findByDisplayValue('Theirs'), ' in Kleer');
  // A row that nobody has written in is no choice.
  await userEvent.click(screen.getByText('Lägg till alternativ'));
  await userEvent.click(screen.getByText('Spara'));
  await waitFor(() => expect(call.mock.lastCall?.[0]).toMatchObject([{ do: 'change' }]));
  expect(call.mock.lastCall?.[0]).toEqual([
    { do: 'change', with: { changes: [{ kind: 'field', id: 'f', set: { words: 'Theirs in Kleer' }, from: { words: 'Theirs' } }] } },
  ]);
});

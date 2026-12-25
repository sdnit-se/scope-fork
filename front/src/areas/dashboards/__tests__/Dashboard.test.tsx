import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from '@dr.pogodin/react-helmet';
import { Route, Routes } from 'react-router-dom';
import { scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import Dashboard from '~/areas/dashboards/Dashboard';

jest.mock('~/areas/dashboards/Chart', () => ({
  Chart: () => null,
  StyledSaid: 'div',
}));
jest.mock('~/areas/dashboards/Settings', () => ({
  Settings: ({ name, onName }: { name: string; onName: (to: string) => void }) => (
    <input value={name} onChange={({ target }) => onName(target.value)} />
  ),
}));
jest.mock('~/areas/dashboards/Grid', () => ({ Grid: () => null }));

const dashboard = kind('dashboard', [
  field('name'),
  field('layout', { type: 'data' }),
]);

it('goes on from where somebody was when they come back from another page', async () => {
  const { World } = around([dashboard]);
  const row = {
    id: 'd1',
    name: 'Veckan',
    trashed_at: null,
    layout: { tabs: [{ id: 't', title: 'Nu', blocks: [{ id: 'b', type: 'web', at: { x: 0, y: 0, w: 4, h: 4 } }] }] },
  };
  jest.spyOn(scope, 'act').mockResolvedValue({ answer: { rows: [row], rests: [] } } as never);
  globalThis.fetch = jest.fn(() => new Promise(() => {})) as typeof fetch;
  let answer = () => {};
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    show: (answer: unknown) => void,
  ) => {
    const now = answer;
    answer = () => {
      now();
      void ask().then(show);
    };

    return () => {};
  }) as never);
  const open = () =>
    render(
      <HelmetProvider>
        <Routes location="/object/dashboard/d1">
          <Route path="/object/dashboard/:id" element={<Dashboard />} />
        </Routes>
      </HelmetProvider>,
      { wrapper: World },
    );

  const first = open();
  // Nobody arranges what has not come yet, and saves nothing in its place.
  expect(screen.queryByText('Redigera')).toBeNull();
  answer();
  await userEvent.click(await screen.findByText('Redigera'));
  const name = await screen.findByDisplayValue('Veckan');
  await userEvent.type(name, ' i korthet');
  first.unmount();
  open();
  answer();
  expect(await screen.findByDisplayValue('Veckan i korthet')).toBeVisible();
});

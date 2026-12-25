import { render, screen, waitFor } from '@testing-library/react';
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

const BLOCKS = [{ id: 'b', type: 'web', at: { x: 0, y: 0, w: 4, h: 4 } }];

/** A dashboard that somebody opens, leaves and comes back to in the same tab. */
const start = (id: string, tabs: object[]) => {
  const { World } = around([dashboard]);
  const row = { id, name: 'Veckan', trashed_at: null, layout: { tabs } };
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
        <Routes location={`/object/dashboard/${id}`}>
          <Route path="/object/dashboard/:id" element={<Dashboard />} />
        </Routes>
      </HelmetProvider>,
      { wrapper: World },
    );

  return { open, answer: () => answer() };
};

it('goes on from where somebody was when they come back from another page', async () => {
  const { open, answer } = start('d1', [{ id: 't', title: 'Nu', blocks: BLOCKS }]);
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

it('goes on with tabs that nothing stands on yet too', async () => {
  const { open, answer } = start('d2', []);
  const first = open();
  answer();
  await userEvent.click(await screen.findByText('Ny flik'));
  // The button that makes one, and the tab that it made.
  const { length } = screen.getAllByText('Ny flik');
  expect(length).toBeGreaterThan(1);
  first.unmount();
  open();
  answer();
  await waitFor(() =>
    expect(screen.getAllByText('Ny flik')).toHaveLength(length),
  );
});

it('is read as usual by whoever pressed Edit, changed nothing and comes back', async () => {
  const { open, answer } = start('d3', [{ id: 't', title: 'Nu', blocks: BLOCKS }]);
  const first = open();
  answer();
  await userEvent.click(await screen.findByText('Redigera'));
  expect(screen.queryByText('Redigera')).toBeNull();
  first.unmount();
  open();
  answer();
  expect(await screen.findByText('Redigera')).toBeVisible();
});

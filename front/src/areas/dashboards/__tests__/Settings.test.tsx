import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { type Table } from '~/areas/dashboards/layout';
import { Settings } from '~/areas/dashboards/Settings';

// What draws charts can only be loaded by a browser.
jest.mock('d3-shape', () => ({}));

afterEach(() => jest.restoreAllMocks());

it('offers the views that everybody sees for a list, and the one that it shows', async () => {
  const rows = [
    { id: 'all', name: 'Largest', kind: 'company', owner: null },
    { id: 'mine', name: 'My own', kind: 'company', owner: { id: 'me', name: 'Me' } },
    { id: 'was', name: 'Chosen before', kind: 'company', owner: { id: 'me', name: 'Me' } },
  ];
  jest.spyOn(scope, 'act').mockImplementation((async (_: string, ask: { where?: unknown }) => ({
    answer: {
      rests: [],
      rows: JSON.stringify(ask.where) === JSON.stringify({ any: [{ field: 'owner', empty: true }, { field: 'id', is: 'was' }] }) ? [rows[0], rows[2]] : rows,
    },
  })) as never);
  jest.spyOn(scope, 'watch').mockImplementation(((ask: () => Promise<unknown>, hear: (answer: unknown) => void) => {
    void ask().then(hear);
    return () => undefined;
  }) as never);
  const { World } = around([kind('company', [field('name')]), kind('view', [field('name')])]);
  const table: Table = { id: 't', type: 'table', title: 'List', at: { row: 0, column: 0, rows: 4, columns: 6 }, view: 'was' };
  const tab = { id: 'tab', title: 'Now', blocks: [table] };
  const nothing = () => undefined;
  render(
    <Settings name="" onName={nothing} tabs={[tab]} onTabs={nothing} tab={tab} onTab={nothing} block={table} onBlock={nothing} onPick={nothing} />,
    { wrapper: World },
  );
  expect(screen.getByText(/^Andra ser inget här om vyn bara är din/)).toBeVisible();
  await userEvent.click(await screen.findByText('Chosen before · company · Bara jag'));
  expect(await screen.findByText('Largest · company')).toBeInTheDocument();
  expect(screen.queryByText(/^My own/)).toBeNull();
});

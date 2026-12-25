import { render, screen } from '@testing-library/react';
import { scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { Table } from '~/areas/dashboards/Table';

// What draws charts can only be loaded by a browser.
jest.mock('d3-shape', () => ({}));

const largest = {
  id: 'v',
  name: 'Largest',
  looks: 'table',
  ask: { kind: 'company', order: ['-invoiced'] },
  columns: [{ field: 'name' }],
  groups: null,
  owner: null,
};
const at = { row: 0, column: 0, rows: 4, columns: 6 };

/** The block as somebody sees it to whom these fields of a customer are open. */
const shown = async (...fields: string[]) => {
  jest.spyOn(scope, 'act').mockImplementation((async (
    does: string,
    ask: { kind: string },
  ) => ({
    answer:
      does === 'total'
        ? { groups: [{ key: null, count: 1 }], rests: [] }
        : {
            rests: [],
            rows:
              ask.kind === 'view' ? [largest] : [{ id: 'a', name: 'Fjell' }],
          },
  })) as unknown as typeof scope.act);
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    hear: (answer: unknown) => void,
  ) => {
    void ask().then(hear);
    return () => {};
  }) as unknown as typeof scope.watch);
  const { World } = around([
    kind(
      'company',
      fields.map((name) => field(name)),
    ),
    kind('view', [field('name')]),
  ]);
  render(
    <Table table={{ id: 't', type: 'table', title: 'Largest', at, view: 'v' }} />,
    { wrapper: World },
  );
};

afterEach(() => jest.restoreAllMocks());

it('says that it is closed when somebody may not see what its rows are the first of', async () => {
  await shown('name');
  expect(
    await screen.findByText(
      'Det här visar något som är stängt för dig, eller som inte finns längre.',
    ),
  ).toBeVisible();
  expect(screen.queryByText('Fjell')).toBeNull();
});

it('shows the rows to somebody who may', async () => {
  await shown('name', 'invoiced');
  expect(await screen.findByText('name')).toBeInTheDocument();
  expect(screen.queryByText(/stängt för dig/)).toBeNull();
});

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Find, type Linked } from 'scope';

import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { around, field, kind } from '@/records/__tests__/cell';
import { draftsState, type Page, pagesState } from '@/records/page/pages';
import { RecordPage } from '@/records/page/RecordPage';
import { Trashed } from '@/records/page/Trashed';
import { useRow } from '@/records/seen';
import { WorkspaceSurfaceContext } from '@/ui/layout/contexts/WorkspaceSurfaceContext';

const company = kind('company', [
  field('name'),
  field('city'),
  field('street'),
  field('people', {
    type: 'links',
    links: 'person',
    reads: ['person.company'],
  }),
]);
const person = kind('person', [
  field('name'),
  field('title'),
  field('company', { type: 'link', links: 'company' }),
]);

const layout = {
  tabs: [
    {
      id: 'home',
      title: 'Home',
      blocks: [
        {
          type: 'fields',
          title: 'Fields',
          groups: [{ fields: ['city'] }],
          more: ['street'],
        },
      ],
    },
    {
      id: 'contacts',
      title: 'Kontakter',
      blocks: [{ type: 'field', field: 'people', looks: 'table' }],
    },
    { id: 'none', title: 'Hemligt', blocks: [{ type: 'nobody.has.it' }] },
    {
      id: 'more',
      title: 'Mer',
      blocks: [{ type: 'field', field: 'city' }],
    },
  ],
};

const page: Page = {
  id: 'l',
  name: null,
  sort: 'record',
  kind: 'company',
  layout,
};

type Asked = { do: string; with: Find & { changes?: unknown[] } };

/** A server that has these rows, by kind. A test on the id and one on a link are all it knows. What it gives back is all it was asked. */
const serve = (rows: Record<string, Record<string, unknown>[]>) => {
  const asked: Asked[] = [];
  globalThis.fetch = jest.fn((address: string, { body }: { body?: string }) => {
    if (!address.endsWith('/do')) return new Promise(() => {});
    const { steps } = JSON.parse(body ?? '{}') as { steps: Asked[] };
    asked.push(...steps);
    const answers = steps.map(({ do: what, with: ask }) =>
      what === 'change'
        ? { touched: 1 }
        : {
            rests: [ask.kind],
            rows: (rows[ask.kind] ?? []).filter(
              (row) =>
                Boolean(row.trashed_at) === Boolean(ask.trashed) &&
                (ask.where?.field !== 'id' ||
                  [ask.where.is].flat().includes(row.id)) &&
                // A row that says nothing of its links stands in every list.
                (!ask.where?.field ||
                  !(ask.where.field in row) ||
                  ask.where.field === 'id' ||
                  (row[ask.where.field] as Linked | null)?.id === ask.where.is),
            ),
          },
    );

    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ id: '', changes: [], later: [], answers }),
    });
  }) as unknown as typeof fetch;

  return asked;
};

const kim = { id: 'p1', name: 'Kim Lund', title: 'IT-chef' };

beforeEach(() => localStorage.clear());

it('is arranged as the company has it: fields to the left, and the rest in tabs', async () => {
  const asked = serve({ person: [kim] });
  const { store, World } = around([company, person]);
  store.set(pagesState, [page]);
  const row = { id: 'c1', name: 'Nordkraft', city: 'Umeå', street: null };
  render(
    <World>
      <RecordPage kind={company} row={row} />
    </World>,
  );

  expect(await screen.findByText('Kim Lund')).toBeVisible();
  expect(screen.getByText('IT-chef')).toBeVisible();
  expect(screen.getByText('Umeå')).toBeVisible();
  expect(screen.queryByText('Hemligt')).toBeNull();
  expect(
    asked.find(({ with: ask }) => ask.kind === 'person')?.with,
  ).toMatchObject({ where: { field: 'company', is: 'c1' } });

  const more = screen.getByRole('button', { name: /\(1\)/ });
  expect(more).toHaveAttribute('aria-expanded', 'false');
  await userEvent.click(more);
  expect(more).toHaveAttribute('aria-expanded', 'true');
});

it('shows at once in the panel what a wide page has in a tab of its own, as on a phone', async () => {
  const { store, World } = around([company]);
  const text = { type: 'field', field: 'city' };
  store.set(pagesState, [
    {
      ...page,
      layout: {
        tabs: [
          { title: 'Hem', blocks: [{ ...text, only: 'phone' }, { type: 'field', field: 'street' }] },
          { title: 'Texten', blocks: [{ ...text, only: 'screen' }] },
        ],
      },
    },
  ]);
  const row = { id: 'c1', name: 'Nordkraft', city: 'Umeå', street: 'Kajen 1' };
  render(
    <World>
      <WorkspaceSurfaceContext.Provider
        value={{ type: 'side-panel', instanceId: 'beside', ownsRouteLocation: false }}
      >
        <RecordPage kind={company} row={row} />
      </WorkspaceSurfaceContext.Provider>
    </World>,
  );

  expect(await screen.findByText('Kajen 1')).toBeVisible();
  expect(screen.getByText('Umeå')).toBeVisible();
  expect(screen.queryByText('Texten')).toBeNull();
});

it('makes a new record of a table with the link filled in', async () => {
  const asked = serve({ person: [] });
  const { store, World } = around([company, person]);
  store.set(pagesState, [page]);
  render(
    <World>
      <RecordPage kind={company} row={{ id: 'c1', name: 'Nordkraft' }} />
    </World>,
  );
  await userEvent.click(await screen.findByText('Lägg till ny'));
  await waitFor(() =>
    expect(asked).toContainEqual({
      do: 'change',
      with: {
        changes: [
          expect.objectContaining({
            kind: 'person',
            make: true,
            set: { company: 'c1' },
          }),
        ],
      },
    }),
  );
});

it('reads a record in the trash, says so and takes it back', async () => {
  const asked = serve({
    company: [{ id: 'c1', name: 'Nordkraft', trashed_at: '2026-12-24' }],
  });
  const { World } = around([company]);
  const Page = ({ id }: { id: string }) => {
    const { row } = useRow('company', id, ['name']);

    return row === null ? (
      <p>Nobody</p>
    ) : (
      row && <Trashed kind={company} row={row} />
    );
  };
  const { rerender } = render(
    <World>
      <Page id="c1" />
    </World>,
  );
  expect(await screen.findByText('Denna post har raderats')).toBeVisible();
  await userEvent.click(screen.getByText('Återställ'));
  await waitFor(() =>
    expect(asked).toContainEqual({
      do: 'change',
      with: { changes: [{ kind: 'company', id: 'c1', trash: false }] },
    }),
  );

  rerender(
    <World>
      <Page id="c2" />
    </World>,
  );
  expect(await screen.findByText('Nobody')).toBeVisible();
});

it('lists people who stand on a mailing list, puts one more there and takes one off', async () => {
  const list = kind('list', [
    field('name'),
    field('people', {
      type: 'links',
      links: 'person',
      reads: ['listed.list', 'listed.person'],
    }),
  ]);
  const listed = kind('listed', [
    field('list', { type: 'link', links: 'list' }),
    field('person', { type: 'link', links: 'person' }),
  ]);
  const asked = serve({
    listed: [{ id: 'k1', person: { id: 'p1', name: 'Kim Lund' } }],
    person: [kim, { id: 'p2', name: 'Åsa Öberg' }],
  });
  const { store, World } = around([list, person, listed]);
  store.set(pagesState, [
    {
      ...page,
      kind: 'list',
      layout: {
        tabs: [
          {
            title: 'People',
            blocks: [
              {
                type: 'field',
                field: 'people',
                looks: 'table',
                columns: [{ field: 'title' }],
              },
            ],
          },
        ],
      },
    },
  ]);
  render(
    <World>
      <RecordPage kind={list} row={{ id: 'l1', name: 'Nyheter' }} />
    </World>,
  );

  expect(await screen.findByText('IT-chef')).toBeVisible();
  expect(asked.map(({ with: ask }) => ask)).toContainEqual(
    expect.objectContaining({
      kind: 'person',
      where: { field: 'id', is: ['p1'] },
    }),
  );

  const changes = () =>
    asked.filter(({ do: what }) => what === 'change').map((one) => one.with);
  await userEvent.click(screen.getAllByLabelText('Koppla från')[0]);
  await waitFor(() =>
    expect(changes()).toEqual([
      { changes: [{ kind: 'listed', id: 'k1', trash: true }] },
    ]),
  );

  await userEvent.click(
    screen.getByRole('button', { name: 'Lägg till relation' }),
  );
  await userEvent.click(
    await screen.findByRole('option', { name: 'Åsa Öberg' }),
  );
  await waitFor(() =>
    expect(changes().at(-1)).toEqual({
      changes: [
        {
          kind: 'listed',
          id: expect.any(String),
          make: true,
          set: { list: 'l1', person: 'p2' },
        },
      ],
    }),
  );
});

it('asks before it takes somebody away from another company, and names it', async () => {
  const asked = serve({
    person: [
      kim,
      { id: 'p2', name: 'Åsa Öberg', company: { id: 'c2', name: 'Sydkraft' } },
      { id: 'p3', name: 'Bo Ek', company: null },
    ],
  });
  const { store, World } = around([company, person]);
  store.set(pagesState, [page]);
  render(
    <World>
      <RecordPage kind={company} row={{ id: 'c1', name: 'Nordkraft' }} />
    </World>,
  );
  const changes = () =>
    asked.filter(({ do: what }) => what === 'change').map((one) => one.with);
  const linked = (id: string, from: string | null) => ({
    changes: [{ kind: 'person', id, set: { company: 'c1' }, from: { company: from } }],
  });
  const pick = async (name: string) => {
    await userEvent.click(await screen.findByRole('button', { name: 'Lägg till relation' }));
    await userEvent.click(await screen.findByRole('option', { name }));
  };

  await pick('Åsa Öberg');
  expect(await screen.findByText('Åsa Öberg är kopplad till Sydkraft')).toBeVisible();
  expect(screen.getByText('Om du fortsätter kopplas Åsa Öberg till Nordkraft i stället, och inte längre till Sydkraft.')).toBeVisible();
  expect(changes()).toEqual([]);
  await userEvent.click(screen.getByRole('button', { name: 'Avbryt' }));
  expect(changes()).toEqual([]);

  await pick('Åsa Öberg');
  await userEvent.click(await screen.findByRole('button', { name: 'Koppla till Nordkraft' }));
  await waitFor(() => expect(changes()).toEqual([linked('p2', 'c2')]));

  await pick('Bo Ek');
  await waitFor(() => expect(changes()).toEqual([linked('p2', 'c2'), linked('p3', null)]));
});

it('says where the people of a mailing list come from that follows a view, and lets nobody put one there by hand', async () => {
  const list = kind('list', [
    field('name'),
    field('people', { type: 'links', links: 'person', reads: ['listed.list', 'listed.person'] }),
    field('view', { type: 'link', links: 'view' }),
  ]);
  const listed = kind('listed', [
    field('list', { type: 'link', links: 'list' }),
    field('person', { type: 'link', links: 'person' }),
  ]);
  serve({ listed: [], person: [kim] });
  const { store, World } = around([list, person, listed]);
  store.set(pagesState, [
    { ...page, kind: 'list', layout: { tabs: [{ title: 'People', blocks: [{ type: 'field', field: 'people' }] }] } },
  ]);
  render(
    <World>
      <RecordPage kind={list} row={{ id: 'l1', name: 'Nyheter', view: { id: 'v1', name: 'Kunder' } }} />
    </World>,
  );

  expect(await screen.findByText('De kommer från vyn Kunder.')).toBeVisible();
  expect(screen.queryByText('Inget här än')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Lägg till relation' })).toBeNull();
});

it('is arranged where it stands: a new tab with a block on it, and nothing saved before Save', async () => {
  const asked = serve({ person: [kim] });
  const { store, World } = around([company, person]);
  store.set(pagesState, [page]);
  store.set(isLayoutCustomizationModeEnabledState.atom, true);
  render(
    <World>
      <RecordPage kind={company} row={{ id: 'c1', name: 'Nordkraft' }} />
    </World>,
  );

  await userEvent.click(await screen.findByRole('button', { name: 'Ny flik' }));
  const beside = await screen.findByRole('complementary');
  const title = within(beside).getByRole('textbox');
  await userEvent.clear(title);
  await userEvent.type(title, 'Var');
  await userEvent.click(within(beside).getByRole('button', { name: /Välj ett/ }));
  await userEvent.click(await screen.findByRole('option', { name: 'city' }));

  expect(store.get(draftsState)['record.company'].tabs.at(-1)).toMatchObject({
    title: 'Var',
    blocks: [{ type: 'field', field: 'city', title: 'city' }],
  });
  expect(store.get(draftsState)['record.company'].tabs).toHaveLength(5);
  expect(asked.filter(({ do: what }) => what === 'change')).toEqual([]);
});

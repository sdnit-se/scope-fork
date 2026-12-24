import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Find } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { type Page, pagesState } from '@/records/page/pages';
import { RecordPage } from '@/records/page/RecordPage';
import { Trashed } from '@/records/page/Trashed';
import { useRow } from '@/records/seen';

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

/** A server that has these rows, by kind. A test on the id is the only one it knows. What it gives back is all it was asked. */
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
                (ask.where?.field !== 'id' || row.id === ask.where.is),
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

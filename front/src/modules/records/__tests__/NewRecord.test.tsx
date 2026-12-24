import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { around, field, kind } from '@/records/__tests__/cell';
import { formState, useOpenForm } from '@/records/form/form';
import { NewRecord } from '@/records/form/NewRecord';
import { pagesState } from '@/records/page/pages';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';
import { SidePanelPageComponentInstanceContext } from '@/side-panel/states/contexts/SidePanelPageComponentInstanceContext';

const deal = kind('deal', [
  field('name'),
  field('place'),
  field('hours', { type: 'number' }),
  field('worked_out', { sets: false }),
]);

type Change = { kind: string; id: string; make?: boolean; set: object };

/** The server's answer to every call, and what it was asked to change. */
const serve = (status = 200, refusal?: object) => {
  const changed: Change[][] = [];
  globalThis.fetch = jest.fn((address: string, { body }: { body?: string }) => {
    if (!address.endsWith('/do')) return new Promise(() => {});
    const { steps } = JSON.parse(body ?? '{}') as {
      steps: { do: string; with: { changes: Change[] } }[];
    };
    changed.push(...steps.map((step) => step.with.changes));

    return Promise.resolve({
      ok: status === 200,
      status,
      json: () =>
        Promise.resolve(
          refusal ?? { id: '', changes: [], later: [], answers: [{}] },
        ),
    });
  }) as typeof fetch;

  return changed;
};

const Begin = () => {
  const openForm = useOpenForm();

  return (
    <button onClick={() => openForm(deal, { place: 'Umeå' }, false)}>
      begin
    </button>
  );
};

const begin = async () => {
  const { store, World } = around([deal]);
  store.set(pagesState, [
    {
      id: 'form',
      name: null,
      sort: 'form',
      kind: 'deal',
      layout: {
        tabs: [
          {
            title: 'New',
            blocks: [
              { type: 'fields', groups: [{ fields: ['name', 'place'] }] },
            ],
          },
        ],
      },
    },
  ]);
  const Panel = ({ page }: { page: string }) => (
    <World>
      <SidePanelPageComponentInstanceContext.Provider
        value={{ instanceId: page }}
      >
        <Begin />
        <NewRecord />
      </SidePanelPageComponentInstanceContext.Provider>
    </World>
  );
  const { rerender } = render(<Panel page="none" />);
  await userEvent.click(screen.getByText('begin'));
  const page =
    store.get(sidePanelNavigationStackState.atom).at(-1)?.pageId ?? '';
  rerender(<Panel page={page} />);

  return { store, page };
};

const make = () =>
  userEvent.click(screen.getByRole('button', { name: /^Skapa/ }));

it('asks for what the company chose, and makes the record with what was typed and what was filled in', async () => {
  const changed = serve();
  await begin();

  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet');
  expect(screen.queryByLabelText('hours')).toBeNull();
  expect(changed).toEqual([]);
  await make();

  await waitFor(() =>
    expect(changed).toEqual([
      [
        {
          kind: 'deal',
          id: expect.any(String),
          make: true,
          set: { name: 'Åkeriet', place: 'Umeå' },
        },
      ],
    ]),
  );
});

it('shows the other fields that can be filled in, and none that is worked out', async () => {
  serve();
  await begin();
  await userEvent.click(screen.getByText(/\(3\)/));

  expect(screen.getByLabelText('hours')).toBeVisible();
  expect(screen.queryByLabelText('worked_out')).toBeNull();
});

it('keeps what was typed when the server refuses it', async () => {
  serve(422, { code: 'needed', sentence: 'Name it.', field: 'name' });
  const { store, page } = await begin();
  await userEvent.type(await screen.findByRole('textbox'), 'Ö');
  await make();

  expect(await screen.findByText('Name it.')).toBeVisible();
  expect(screen.getByText('Ö')).toBeVisible();
  expect(store.get(formState.atomFamily({ instanceId: page }))).toBeDefined();
});

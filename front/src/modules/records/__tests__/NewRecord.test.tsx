import { cleanup, render, screen, waitFor } from '@testing-library/react';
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
  field('email', { type: 'email' }),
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
    <button onClick={() => openForm(deal, { place: 'Umeå' }, true)}>
      begin
    </button>
  );
};

const begin = async ({ store, World } = around([deal])) => {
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

afterEach(() => sessionStorage.clear());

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
  await userEvent.click(screen.getByText(/\(4\)/));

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

it('has what somebody wrote and never made when they begin again, also after the page was loaded anew', async () => {
  const changed = serve();
  const world = around([deal]);
  await begin(world);
  // They are still writing when the page goes.
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet');
  window.dispatchEvent(new Event('pagehide'));
  expect(sessionStorage.getItem('unsent')).toContain('Åkeriet');
  // What the form filled in by itself is not theirs.
  expect(sessionStorage.getItem('unsent')).not.toContain('Umeå');
  cleanup();

  await begin(world);
  expect(await screen.findByText('Åkeriet')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Börja om' }));
  expect(screen.queryByText('Åkeriet')).toBeNull();
  expect(sessionStorage.getItem('unsent')).not.toContain('Åkeriet');
  expect(changed).toEqual([]);
});

it('lets go of what was written once it is made', async () => {
  serve();
  const world = around([deal]);
  await begin(world);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet');
  await make();
  await waitFor(() =>
    expect(sessionStorage.getItem('unsent') ?? '').not.toContain('Åkeriet'),
  );
  cleanup();
  await begin(world);
  expect(screen.queryByText('Åkeriet')).toBeNull();
});

it('makes nothing of half an address, and all of what was typed in the box that is open', async () => {
  const changed = serve();
  await begin();
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet');
  await userEvent.click(screen.getByText(/\(4\)/));
  await userEvent.click(screen.getByLabelText('email'));
  await userEvent.keyboard('asa@fjell{Control>}{Enter}{/Control}');
  await new Promise((then) => setTimeout(then, 300)); process.stderr.write('DBG ' + JSON.stringify(changed) + ' ' + [...document.querySelectorAll('input')].map((e) => e.placeholder + '=' + e.value + ' ' + e.getAttribute('aria-invalid')).join('; ') + ' ' + document.activeElement?.outerHTML.slice(0, 200) + '\n');
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(changed).toEqual([]);
  await userEvent.keyboard('.example{Control>}{Enter}{/Control}');
  await waitFor(() =>
    expect(changed[0]?.[0].set).toMatchObject({
      name: 'Åkeriet',
      email: 'asa@fjell.example',
    }),
  );
});

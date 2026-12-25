import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Kind } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { formState, useOpenForm } from '@/records/form/form';
import { NewRecord } from '@/records/form/NewRecord';
import { pagesState } from '@/records/page/pages';
import { see } from '@/records/seen';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';
import { SidePanelPageComponentInstanceContext } from '@/side-panel/states/contexts/SidePanelPageComponentInstanceContext';
import { leaveInputs } from '@/ui/input/hooks/useLeaveInput';

const deal = kind('deal', [
  field('name'),
  field('place'),
  field('sort', {
    type: 'choice',
    choices: [{ is: 'new', words: 'Ny' }],
  }),
  field('hours', { type: 'number' }),
  field('skills', {
    type: 'choices',
    choices: [{ is: 'blood', words: 'Blood' }],
  }),
  field('worked_out', { sets: false }),
]);

type Change = { kind: string; id: string; make?: boolean; set: object };

/** The server's answer to every call, and what it was asked to change. `there` are the records that it has, for whoever asks. */
const serve = (status = 200, refusal?: object, there: { id: string }[] = []) => {
  const changed: Change[][] = [];
  globalThis.fetch = jest.fn((address: string, { body }: { body?: string }) => {
    if (!address.endsWith('/do')) return new Promise(() => {});
    const { steps } = JSON.parse(body ?? '{}') as {
      steps: { do: string; with: { changes: Change[] } }[];
    };
    if (steps[0].do === 'find')
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({ answers: [{ rows: there, rests: [] }] }),
      });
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

const Begin = ({ of }: { of: Kind }) => {
  const openForm = useOpenForm();
  const values = of === deal ? { place: 'Umeå' } : {};

  return (
    <button onClick={() => openForm(of, values, true)}>
      begin
    </button>
  );
};

const begin = async (
  { store, World } = around([deal]),
  fields = ['name', 'place'],
  of = deal,
) => {
  store.set(pagesState, [
    {
      id: 'form',
      name: null,
      sort: 'form',
      kind: of.name,
      layout: {
        tabs: [
          {
            title: 'New',
            blocks: [
              { type: 'fields', groups: [{ fields }] },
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
        <Begin of={of} />
        <NewRecord />
      </SidePanelPageComponentInstanceContext.Provider>
    </World>
  );
  const { rerender } = render(<Panel page="none" />);
  await userEvent.click(screen.getByText('begin'));
  const page =
    store.get(sidePanelNavigationStackState.atom).at(-1)?.pageId ?? '';
  rerender(<Panel page={page} />);

  return {
    store,
    page,
    /** They look at another page and come back. */
    lookAway: () => {
      rerender(<Panel page="none" />);
      rerender(<Panel page={page} />);
    },
  };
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

it('has all of what is typed right after a Tab in the next field', async () => {
  const changed = serve();
  await begin();
  await screen.findByRole('textbox');
  await userEvent.keyboard('Åkeriet{Tab}-Holmsund');
  await waitFor(() =>
    expect(screen.getByRole('textbox')).toHaveValue('Umeå-Holmsund'),
  );
  await make();
  await waitFor(() =>
    expect(changed).toMatchObject([
      [{ set: { name: 'Åkeriet', place: 'Umeå-Holmsund' } }],
    ]),
  );
});

it('goes on with Tab over an address that has been written already', async () => {
  const person = kind('person', [
    field('name'),
    field('email', { type: 'email', shown: { more: 'more_emails' } }),
    field('more_emails', { type: 'emails' }),
    field('place'),
  ]);
  serve();
  await begin(around([person]), ['name', 'email', 'place'], person);
  await screen.findByRole('textbox');
  await userEvent.keyboard('Kim{Tab}');
  expect(await screen.findByPlaceholderText('E-post')).toHaveFocus();
  await userEvent.keyboard('kim@fjell.example{Tab}');
  expect(await screen.findByPlaceholderText('place')).toHaveFocus();
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
  expect(await screen.findByText('Lägg till e-post')).toBeVisible();
  await userEvent.keyboard('{Tab}');
  expect(await screen.findByPlaceholderText('place')).toHaveFocus();
  await userEvent.keyboard('Umeå');
  expect(screen.getByRole('textbox')).toHaveValue('Umeå');
});

it('begins with the first field that is empty, and goes on with Tab from there', async () => {
  serve();
  // The place is filled in from the start.
  await begin(undefined, ['place', 'name', 'hours']);
  expect(await screen.findByPlaceholderText('name')).toHaveFocus();
  await userEvent.keyboard('Åkeriet{Tab}');
  expect(await screen.findByPlaceholderText('hours')).toHaveFocus();
});

it('stays with a company that is not there, and is not made without it', async () => {
  const firm = field('firm', { type: 'link', links: 'company' });
  const changed = serve(200, {
    id: '',
    changes: [],
    later: [],
    answers: [{ hits: [], rows: [] }, { rows: [] }],
  });
  await begin(
    around([kind('deal', [field('name'), firm, field('place')]), kind('company', [field('name')])]),
    ['name', 'firm', 'place'],
  );
  await screen.findByRole('textbox');
  await userEvent.keyboard('Åkeriet{Tab}');
  const box = await screen.findByPlaceholderText('Sök');
  await userEvent.type(box, 'Nybolaget');
  await waitFor(() => expect(box).toHaveAttribute('data-finds-nothing'));
  await userEvent.keyboard('{Tab}');
  expect(screen.getByRole('button', { name: 'Lägg till ny' })).toHaveFocus();
  await new Promise((next) => setTimeout(next, 20));
  expect(screen.getByRole('button', { name: 'Lägg till ny' })).toHaveFocus();
  changed.length = 0;
  await userEvent.keyboard('{Control>}{Enter}{/Control}');
  await waitFor(() => expect(box).toHaveFocus());
  expect(changed).toEqual([]);
});

it('has the text of a task that is not made yet, in the lines it was typed in', async () => {
  const task = kind('task', [field('name'), field('body', { type: 'prose' })]);
  const changed = serve();
  await begin(around([task]), ['name', 'body'], task);
  await screen.findByRole('textbox');
  await userEvent.keyboard('Call Kim{Tab}Wants the price{Enter}and a day');
  await waitFor(() =>
    expect(screen.getByRole('textbox')).toHaveValue(
      'Wants the price\nand a day',
    ),
  );
  await userEvent.keyboard('{Control>}{Enter}{/Control}');
  await waitFor(() =>
    expect(changed).toMatchObject([
      [{ set: { name: 'Call Kim', body: 'Wants the price\nand a day' } }],
    ]),
  );
});

it('is made with the choice whose word was typed last, also when that was not picked', async () => {
  const changed = serve();
  await begin(undefined, ['name', 'sort']);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet{Tab}');
  await userEvent.type(await screen.findByRole('searchbox'), 'ny');
  await userEvent.keyboard('{Control>}{Enter}{/Control}');
  await waitFor(() =>
    expect(changed).toMatchObject([
      [{ set: { name: 'Åkeriet', sort: 'new' } }],
    ]),
  );
});

it('is made at the first press while a list of several choices is open', async () => {
  const changed = serve();
  await begin(undefined, ['name', 'skills']);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet{Enter}');
  await userEvent.click(screen.getByLabelText('skills'));
  await userEvent.click(await screen.findByText('Blood'));
  await make();

  await waitFor(() =>
    expect(changed[0]?.[0].set).toMatchObject({
      name: 'Åkeriet',
      skills: ['blood'],
    }),
  );
});

it('waits with a press while somebody is looking for a choice and has picked none', async () => {
  const changed = serve();
  await begin(undefined, ['name', 'skills']);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet{Enter}');
  await userEvent.click(screen.getByLabelText('skills'));
  await userEvent.keyboard('blo');
  await make();
  await waitFor(() => expect(screen.queryByText('Blood')).toBeNull());
  expect(changed).toEqual([]);
  await make();
  await waitFor(() => expect(changed).toHaveLength(1));
});

it('shows the other fields that can be filled in, and none that is worked out', async () => {
  serve();
  await begin();
  await userEvent.click(screen.getByText(/\(5\)/));

  expect(screen.getByLabelText('hours')).toBeVisible();
  expect(screen.queryByLabelText('worked_out')).toBeNull();
});

it('goes on to the next field with Tab after a choice', async () => {
  serve();
  await begin();
  await userEvent.click(screen.getByText(/\(5\)/));
  await userEvent.click(screen.getByLabelText('sort'));
  await userEvent.click(await screen.findByText('Ny'));
  await waitFor(() => expect(screen.getByLabelText('sort')).toHaveFocus());
  // It is not opened again by getting the keyboard back.
  expect(screen.queryByRole('listbox')).toBeNull();
  await userEvent.tab();
  expect(await screen.findByPlaceholderText('hours')).toHaveFocus();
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

it('offers what somebody wrote and never made when they begin again, also after the page was loaded anew', async () => {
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
  // Whoever types at once writes something new, and can still have what they wrote before.
  expect(screen.queryByText('Åkeriet')).toBeNull();
  expect(sessionStorage.getItem('unsent')).toContain('Åkeriet');
  // The button above the first field is no field to go back to.
  await screen.findByRole('button', { name: 'Hämta det' });
  await userEvent.tab();
  expect(await screen.findByPlaceholderText('place')).toHaveFocus();
  await userEvent.click(screen.getByRole('button', { name: 'Hämta det' }));
  expect(await screen.findByText('Åkeriet')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Hämta det' })).toBeNull();
  expect(changed).toEqual([]);
});

it('keeps what somebody was still writing when something else takes its place', async () => {
  serve();
  await begin();
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet');
  // As Ctrl+K does.
  leaveInputs();
  cleanup();
  expect(sessionStorage.getItem('unsent')).toContain('Åkeriet');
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
  expect(screen.queryByRole('button', { name: 'Hämta det' })).toBeNull();
});

it.each(['the button', 'the keyboard'])(
  'is not made by %s while a number in it is none',
  async (way) => {
    const changed = serve();
    await begin();
    await userEvent.click(screen.getByText(/\(5\)/));
    await userEvent.click(screen.getByLabelText('hours'));
    await userEvent.type(await screen.findByRole('textbox'), 'fem');
    if (way === 'the button') await make();
    // The second time they have been told already.
    else await userEvent.keyboard('{Control>}{Enter}{Enter}{/Control}');
    expect(await screen.findByRole('alert')).toBeVisible();
    await new Promise((then) => setTimeout(then, 50));
    expect(changed).toEqual([]);
  },
);

it('makes one record when the page was loaded anew before the answer came', async () => {
  const world = around([deal]);
  const first = serve(422, { code: 'needed', sentence: 'Wait.' });
  await begin(world);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet');
  await make();
  await screen.findByText('Wait.');
  cleanup();

  const second = serve();
  await begin(world);
  await userEvent.click(await screen.findByText('Hämta det'));
  expect(await screen.findByText('Åkeriet')).toBeVisible();
  await make();
  await waitFor(() => expect(second).toHaveLength(1));
  expect(second).toMatchObject([[{ set: { name: 'Åkeriet', place: 'Umeå' } }]]);
  expect(second).toEqual(first);
});

it('does not have the next record written over one that was made while no answer came', async () => {
  const world = around([deal]);
  const first = serve(503, { code: 'busy', sentence: 'No answer.' });
  await begin(world);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet');
  await make();
  await screen.findByText('No answer.', undefined, { timeout: 5_000 });
  cleanup();

  const [{ id }] = first[0];
  // The server may keep it in another form, as it does a time or an address.
  const made = { id, name: 'ÅKERIET' };
  const second = serve(200, undefined, [made]);
  await begin(world);
  expect(await screen.findByText(/fast inget svar kom/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Hämta det' })).toBeNull();
  expect(sessionStorage.getItem('unsent')).not.toContain('Åkeriet');
  await userEvent.type(await screen.findByRole('textbox'), 'Varvet');
  await make();
  await waitFor(() => expect(second).toHaveLength(1));
  expect(second[0]).toMatchObject([{ make: true, set: { name: 'Varvet' } }]);
  expect(second[0][0].id).not.toBe(id);
});

it('can be saved at the next press when a list has meanwhile shown what is worked out of it', async () => {
  const world = around([deal]);
  const first = serve(503, { code: 'busy', sentence: 'No answer.' });
  await begin(world);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet');
  await make();
  await screen.findByText('No answer.', undefined, { timeout: 5_000 });

  const [{ id }] = first[0];
  act(() => see(world.store, 'deal', [{ id, worked_out: 'Åkeriet i Umeå' }]));
  const second = serve();
  await make();
  await waitFor(() => expect(second).toHaveLength(1));
  expect(second[0]).toEqual([
    { kind: 'deal', id, make: true, set: { name: 'Åkeriet', place: 'Umeå' } },
  ]);
});

it('has what was emptied since the first try emptied on the record that it made', async () => {
  const world = around([deal]);
  serve(503, { code: 'busy', sentence: 'No answer.' });
  const { lookAway } = await begin(world, ['name', 'place']);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet{Enter}');
  await make();
  await screen.findByText('No answer.', undefined, { timeout: 5_000 });
  lookAway();
  await userEvent.click(await screen.findByLabelText('place'));
  await userEvent.clear(await screen.findByRole('textbox'));
  await userEvent.keyboard('{Enter}');

  const changed = serve(409, { code: 'taken', sentence: 'It is there.' });
  await make();
  await waitFor(() => expect(changed).toHaveLength(2));
  expect(changed[1]).toMatchObject([{ set: { name: 'Åkeriet', place: null } }]);
});

it('makes what was added since the first try, and not once more what that one made', async () => {
  const first = serve(503, { code: 'busy', sentence: 'No answer.' });
  const { store, page } = await begin();
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet');
  await make();
  await screen.findByText('No answer.', undefined, { timeout: 5_000 });
  const [{ id }] = first[0];
  // As when they write a company that is not there yet in the form.
  const values = { name: 'Varvet' };
  store
    .get(formState.atomFamily({ instanceId: page }))
    ?.made.push({ kind: 'company', id: 'c1', values });
  act(() => see(store, 'deal', [{ id, company: { id: 'c1', name: 'Varvet' } }]));

  const changed = serve(409, { code: 'taken', sentence: 'It is there.' });
  await make();
  await waitFor(() => expect(changed).toHaveLength(2));
  expect(changed[1]).toEqual([
    { kind: 'company', id: 'c1', make: true, set: values },
    { kind: 'deal', id, set: { name: 'Åkeriet', place: 'Umeå', company: 'c1' } },
  ]);
});

it('still has what somebody wrote after the press that made the record, for another one', async () => {
  const world = around([deal]);
  const first = serve(503, { code: 'busy', sentence: 'No answer.' });
  const { page } = await begin(world, ['name', 'hours']);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet{Enter}');
  await make();
  await screen.findByText('No answer.', undefined, { timeout: 5_000 });
  await userEvent.click(screen.getByLabelText('hours'));
  await userEvent.type(await screen.findByRole('textbox'), '40{Enter}');
  // And a company that is not there yet, which went along with nothing.
  const values = { name: 'Varvet' };
  world.store
    .get(formState.atomFamily({ instanceId: page }))
    ?.made.push({ kind: 'company', id: 'c1', values });
  const company = { id: 'c1', name: 'Varvet' };
  act(() => see(world.store, 'deal', [{ id: first[0][0].id, company }]));
  cleanup();

  const [{ id }] = first[0];
  const made = { id, name: 'Åkeriet' };
  const second = serve(200, undefined, [made]);
  await begin(world, ['name', 'hours']);
  expect(await screen.findByText(/efter det är inte sparat/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Öppna' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Hämta det' }));
  await make();
  await waitFor(() => expect(second).toHaveLength(1));
  expect(second[0]).toMatchObject([
    { kind: 'company', id: 'c1', make: true, set: values },
    { make: true, set: { name: 'Åkeriet', hours: 40, company: 'c1' } },
  ]);
  expect(second[0][1].id).not.toBe(id);
});

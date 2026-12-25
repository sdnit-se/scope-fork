import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Kind, scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { formState, useOpenForm } from '@/records/form/form';
import { NewRecord } from '@/records/form/NewRecord';
import { keepTyped } from '@/records/keepTyped';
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

  const press = () => {
    keepTyped();
    openForm(of, values, true);
  };

  return <button onClick={press}>begin</button>;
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

it('leaves the keys to the page when every field is filled in from the start', async () => {
  serve();
  const heard = jest.fn();
  await begin(undefined, ['place']);
  expect(await screen.findByText('Umeå')).toBeVisible();
  document.addEventListener('keydown', heard);
  await userEvent.keyboard('g');
  document.removeEventListener('keydown', heard);
  expect(heard).toHaveBeenCalledTimes(1);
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

it('has in the text of a note what somebody writes on after Enter in its name', async () => {
  const note = kind('note', [
    field('name'),
    field('kept', { type: 'flag' }),
    field('body', { type: 'prose' }),
  ]);
  const changed = serve();
  await begin(around([note]), ['name', 'kept', 'body'], note);
  await screen.findByRole('textbox');
  await userEvent.keyboard('Möte{Enter}');
  await waitFor(() => expect(screen.getByLabelText('name')).toHaveFocus());
  await userEvent.keyboard('Gick bra. De vill ha tre.');
  await waitFor(() =>
    expect(screen.getByRole('textbox')).toHaveValue('Gick bra. De vill ha tre.'),
  );
  await userEvent.keyboard('{Control>}{Enter}{/Control}');
  await waitFor(() =>
    expect(changed).toMatchObject([
      [{ set: { name: 'Möte', body: 'Gick bra. De vill ha tre.' } }],
    ]),
  );
});

describe('a field that does not come', () => {
  /** They have written for it, and waited until they are told so. */
  const write = async () => {
    const changed = serve();
    await begin(undefined, ['name', 'place', 'hours']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Enter}');
    await waitFor(() => expect(screen.getByLabelText('name')).toHaveFocus());
    keepTyped();
    await userEvent.keyboard('Centrum');
    jest.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: /^Skapa/ }));
    await act(() => jest.advanceTimersByTimeAsync(11_000));
    jest.useRealTimers();
    expect(await screen.findByText(/Inget har skapats än/)).toBeVisible();
    expect(screen.getByText('Centrum')).toBeVisible();
    expect(changed).toEqual([]);

    return changed;
  };

  it('keeps nobody from creating the rest with the next press, and what they typed can be copied', async () => {
    const changed = await write();
    await make();
    await waitFor(() =>
      expect(changed).toMatchObject([
        [{ set: { name: 'Åkeriet', place: 'Umeå' } }],
      ]),
    );
    expect(screen.getByText('Centrum')).toBeVisible();
  });

  it('is given up while somebody waits, and what they typed can still be read', async () => {
    const changed = serve();
    await begin();
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Enter}');
    await waitFor(() => expect(screen.getByLabelText('name')).toHaveFocus());
    jest.useFakeTimers();
    keepTyped();
    for (const key of 'Centrum') fireEvent.keyDown(document.body, { key });
    await act(() => jest.advanceTimersByTimeAsync(12_000));
    fireEvent.click(screen.getByRole('button', { name: /^Skapa/ }));
    await act(() => jest.advanceTimersByTimeAsync(9_000));
    jest.useRealTimers();
    expect(await screen.findByText('Centrum')).toBeVisible();
    expect(changed).toEqual([]);
  });

  it('comes after all, and nothing that is typed later is left out for it', async () => {
    const changed = await write();
    act(() => screen.getByLabelText('place').focus());
    await waitFor(() =>
      expect(screen.getByRole('textbox')).toHaveValue('UmeåCentrum'),
    );
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByLabelText('place')).toHaveFocus());
    const end = keepTyped();
    await userEvent.keyboard('40');
    fireEvent.click(screen.getByRole('button', { name: /^Skapa/ }));
    await new Promise((next) => setTimeout(next, 100));
    expect(changed).toEqual([]);
    act(() => screen.getByLabelText('hours').focus());
    end(true);
    await waitFor(() =>
      expect(changed).toMatchObject([
        [{ set: { place: 'UmeåCentrum', hours: 40 } }],
      ]),
    );
  });

  it('gets what was typed when it comes after all', async () => {
    const changed = await write();
    act(() => screen.getByLabelText('place').focus());
    await waitFor(() =>
      expect(screen.getByRole('textbox')).toHaveValue('UmeåCentrum'),
    );
    await make();
    await waitFor(() =>
      expect(changed).toMatchObject([
        [{ set: { name: 'Åkeriet', place: 'UmeåCentrum' } }],
      ]),
    );
  });
});

it('opens what somebody has left once more with a space, and keeps it when no field comes after it', async () => {
  serve();
  await begin(undefined, ['name']);
  expect(screen.getByText(/Alla fält/)).toBeVisible();
  await screen.findByRole('textbox');
  await userEvent.keyboard('Åkeriet{Enter}');
  await waitFor(() => expect(screen.getByLabelText('name')).toHaveFocus());
  await userEvent.keyboard('x');
  await new Promise((next) => setTimeout(next, 20));
  expect(screen.getByLabelText('name')).toHaveFocus();
  expect(screen.getByLabelText('name')).toHaveTextContent('Åkeriet');
  await userEvent.keyboard(' ');
  expect(await screen.findByRole('textbox')).toHaveValue('Åkeriet');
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

it.each([
  ['off', '{ArrowDown}{ArrowDown}'],
  ['', '{ArrowDown}{ArrowDown}{ArrowDown}'],
])('is made with the choice that the arrows went to (%s)', async (typed, arrows) => {
  const stage = field('stage', {
    type: 'choice',
    choices: [
      { is: 'offer', words: 'Offert' },
      { is: 'sent', words: 'Offert skickad' },
    ],
  });
  const changed = serve();
  await begin(around([kind('deal', [field('name'), stage])]), ['name', 'stage']);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet{Tab}');
  const box = await screen.findByRole('searchbox');
  if (typed === '') await waitFor(() => expect(box).toHaveFocus());
  else await userEvent.type(box, typed);
  await userEvent.keyboard(`${arrows}{Control>}{Enter}{/Control}`);
  await waitFor(() =>
    expect(changed).toMatchObject([[{ set: { stage: 'sent' } }]]),
  );
});

it('has the amount also while the list of currencies is open on top of it', async () => {
  const changed = serve();
  await begin(
    around([kind('deal', [field('name'), field('amount', { type: 'money' })])]),
    ['name', 'amount'],
  );
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet{Tab}');
  await userEvent.type(await screen.findByRole('textbox'), '850');
  await userEvent.click(screen.getByRole('button', { name: /SEK/ }));
  expect(await screen.findByText(/\(EUR\)/)).toBeVisible();
  await userEvent.keyboard('{Control>}{Enter}{/Control}');
  await waitFor(() =>
    expect(changed).toMatchObject([
      [{ set: { amount: { amount: 850, currency: 'SEK' } } }],
    ]),
  );
});

it('stays while somebody looks for a currency', async () => {
  const changed = serve();
  await begin(
    around([kind('deal', [field('name'), field('amount', { type: 'money' })])]),
    ['name', 'amount'],
  );
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet{Tab}');
  await userEvent.type(await screen.findByRole('textbox'), '850');
  await userEvent.click(screen.getByRole('button', { name: /SEK/ }));
  await userEvent.type(await screen.findByRole('searchbox'), 'eur');
  await userEvent.keyboard('{Control>}{Enter}{/Control}');
  await new Promise((next) => setTimeout(next, 100));
  expect(changed).toEqual([]);
  await userEvent.click(screen.getByText(/\(EUR\)/));
  await make();
  await waitFor(() =>
    expect(changed).toMatchObject([
      [{ set: { amount: { amount: 850, currency: 'EUR' } } }],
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

it.each([
  ['sort', 'ny', { sort: 'new' }, 1],
  ['sort', 'ny', { sort: 'new' }, 2],
  ['skills', 'blo', { skills: ['blood'] }, 1],
])(
  'has the %s whose word was typed when the button is pressed (%s, %j, %s presses)',
  async (name, typed, is, presses) => {
    const changed = serve();
    await begin(undefined, ['name', name]);
    await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet{Tab}');
    await userEvent.type(await screen.findByRole('searchbox'), typed);
    const button = screen.getByRole('button', { name: /^Skapa/ });
    if (presses === 1) await userEvent.click(button);
    else await userEvent.dblClick(button);
    await waitFor(() => expect(changed).toHaveLength(1));
    expect(changed[0][0].set).toMatchObject({ name: 'Åkeriet', ...is });
    await new Promise((next) => setTimeout(next, 100));
    expect(changed).toHaveLength(1);
  },
);

describe('a company that is looked for', () => {
  const firm = field('firm', { type: 'link', links: 'company' });
  const kinds = [
    kind('deal', [field('name'), firm, field('place')]),
    kind('company', [field('name')]),
  ];
  /** The search answers when it is told to, with these. */
  const search = (...hits: { id: string; kind: string; name: string }[]) => {
    let answer = () => {};
    const made: object[] = [];
    jest.spyOn(scope, 'call').mockImplementation(async (steps) => {
      const [{ do: does, with: how }] = steps;
      if (does === 'change') made.push((how as { changes: Change[] }).changes[0]);
      if (does === 'search') await new Promise<void>((go) => (answer = go));

      return {
        id: '',
        changes: [],
        later: [],
        answers: steps.map((step) =>
          step.do === 'search' ? { hits } : { rows: [] },
        ),
      };
    });

    return { made, answer: () => answer() };
  };
  afterEach(() => jest.restoreAllMocks());

  it('is waited for by the button, and is in the record', async () => {
    const { made, answer } = search({ id: 'c1', kind: 'company', name: 'Tallmo' });
    await begin(around(kinds), ['name', 'firm', 'place']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    await userEvent.type(await screen.findByPlaceholderText('Sök'), 'tallmo');
    await userEvent.dblClick(screen.getByRole('button', { name: /^Skapa/ }));
    expect(made).toEqual([]);
    await waitFor(() => {
      answer();
      expect(made).toHaveLength(1);
    });
    expect(made).toMatchObject([{ set: { name: 'Åkeriet', firm: 'c1' } }]);
  });

  it.each([
    ['Escape', () => userEvent.keyboard('{Escape}'), undefined],
    ['a press on the next field', () => userEvent.click(screen.getByLabelText('place')), 'c1'],
  ])('is not left out when somebody takes it back with %s while it is looked for', async (_, takeBack, firm) => {
    const { made, answer } = search({ id: 'c1', kind: 'company', name: 'Tallmo' });
    await begin(around(kinds), ['name', 'firm', 'place']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    await userEvent.type(await screen.findByPlaceholderText('Sök'), 'tallmo');
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    await takeBack();
    await waitFor(() => {
      answer();
      expect(screen.queryByPlaceholderText('Sök')).toBeNull();
    });
    await new Promise((next) => setTimeout(next, 100));
    expect(made).toEqual([]);
    await make();
    await waitFor(() => expect(made).toHaveLength(1));
    expect((made as Change[])[0].set).toHaveProperty('name', 'Åkeriet');
    expect((made as (Change & { set: { firm?: string } })[])[0].set.firm).toBe(firm);
  });

  it('is in the record also when somebody has pressed Enter and then elsewhere before they create it', async () => {
    const { made, answer } = search({ id: 'c1', kind: 'company', name: 'Tallmo' });
    await begin(around(kinds), ['name', 'firm', 'place']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    await userEvent.type(await screen.findByPlaceholderText('Sök'), 'tallmo');
    await userEvent.keyboard('{Enter}');
    await userEvent.click(screen.getByLabelText('place'));
    await userEvent.click(screen.getByRole('button', { name: /^Skapa/ }));
    await waitFor(() => {
      answer();
      expect(made).toHaveLength(1);
    });
    expect(made).toMatchObject([{ set: { name: 'Åkeriet', firm: 'c1' } }]);
  });

  it('is the one that the arrows went to', async () => {
    const { made, answer } = search(
      { id: 'c1', kind: 'company', name: 'Tallmo Ett' },
      { id: 'c2', kind: 'company', name: 'Tallmo Två' },
    );
    await begin(around(kinds), ['name', 'firm', 'place']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    await userEvent.type(await screen.findByPlaceholderText('Sök'), 'tallmo');
    await waitFor(() => {
      answer();
      expect(screen.getByText('Tallmo Två')).toBeVisible();
    });
    await userEvent.keyboard('{ArrowDown}{Control>}{Enter}{/Control}');
    await waitFor(() => expect(made).toMatchObject([{ set: { firm: 'c2' } }]));
  });

  it('is followed by the next field when it was picked with Enter, and has a page of its own', async () => {
    const { made, answer } = search({ id: 'c1', kind: 'company', name: 'Tallmo' });
    await begin(around(kinds), ['name', 'firm', 'place']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    await userEvent.type(await screen.findByPlaceholderText('Sök'), 'tallmo');
    await waitFor(() => {
      answer();
      expect(screen.getByText('Tallmo')).toBeVisible();
    });
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByLabelText('firm')).toHaveFocus());
    expect(screen.getByRole('link', { name: /Tallmo/ })).toBeVisible();
    await userEvent.keyboard('{Tab} C{Control>}{Enter}{/Control}');
    await waitFor(() => expect(made).toHaveLength(1));
    expect(made).toMatchObject([
      { set: { name: 'Åkeriet', firm: 'c1', place: 'Umeå C' } },
    ]);
  });

  it.each([
    ['Ctrl+Enter', () => userEvent.keyboard('{Control>}{Enter}{/Control}')],
    ['the button', () => userEvent.click(screen.getByRole('button', { name: /^Skapa/ }))],
  ])('is waited for by %s with all that was typed after it, for the next field', async (_, create) => {
    const { made, answer } = search({ id: 'c1', kind: 'company', name: 'Tallmo' });
    await begin(around(kinds), ['name', 'firm', 'place']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    await userEvent.type(await screen.findByPlaceholderText('Sök'), 'tallmo');
    await userEvent.keyboard('{Enter}{Tab} C');
    await create();
    await new Promise((next) => setTimeout(next, 100));
    expect(made).toEqual([]);
    await waitFor(() => {
      answer();
      expect(made).toHaveLength(1);
    });
    expect(made).toMatchObject([
      { set: { name: 'Åkeriet', firm: 'c1', place: 'Umeå C' } },
    ]);
  });

  it('makes one record, however often the button is pressed while it is waited for', async () => {
    const { made, answer } = search({ id: 'c1', kind: 'company', name: 'Tallmo' });
    await begin(around(kinds), ['name', 'firm', 'place']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    await userEvent.type(await screen.findByPlaceholderText('Sök'), 'tallmo');
    await userEvent.keyboard('{Enter}{Tab} C');
    const button = screen.getByRole('button', { name: /^Skapa/ });
    await userEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'true'));
    await userEvent.click(button);
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    await waitFor(() => {
      answer();
      expect(made).toHaveLength(1);
    });
    await new Promise((next) => setTimeout(next, 100));
    expect(made).toMatchObject([
      { set: { name: 'Åkeriet', firm: 'c1', place: 'Umeå C' } },
    ]);
  });

  it('is not there, and what was typed after it can still be read', async () => {
    const { made, answer } = search();
    await begin(around(kinds), ['name', 'firm', 'place']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    await userEvent.type(await screen.findByPlaceholderText('Sök'), 'talmo');
    await userEvent.keyboard('{Enter}{Tab} Centrum');
    await userEvent.click(screen.getByRole('button', { name: /^Skapa/ }));
    await waitFor(() => {
      answer();
      expect(screen.getByText('Centrum')).toBeVisible();
    });
    expect(screen.getByText(/Det här står inte i något fält/)).toBeVisible();
    expect(made).toEqual([]);

    // They look for another one, and write the same after it.
    const right = search({ id: 'c1', kind: 'company', name: 'Tallmo' });
    const box = screen.getByPlaceholderText('Sök');
    await userEvent.clear(box);
    await userEvent.type(box, 'tallmo');
    await userEvent.keyboard('{Enter}{Tab} Centrum');
    await userEvent.click(screen.getByRole('button', { name: /^Skapa/ }));
    await waitFor(() => {
      right.answer();
      expect(right.made).toHaveLength(1);
    });
    expect(right.made).toMatchObject([
      { set: { name: 'Åkeriet', firm: 'c1', place: 'Umeå Centrum' } },
    ]);
  });

  it('says so when it is looked for too long, and is left out with Escape', async () => {
    const { made } = search({ id: 'c1', kind: 'company', name: 'Tallmo' });
    await begin(around(kinds), ['name', 'firm', 'place']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    await userEvent.type(await screen.findByPlaceholderText('Sök'), 'tallmo');
    await userEvent.keyboard('{Enter}{Tab} C');
    jest.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: /^Skapa/ }));
    await act(() => jest.advanceTimersByTimeAsync(16_000));
    jest.useRealTimers();
    expect(await screen.findByText(/söks fortfarande/)).toBeVisible();
    expect(screen.getByText('C')).toBeVisible();
    expect(made).toEqual([]);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByPlaceholderText('Sök')).toBeNull());
    await make();
    await waitFor(() =>
      expect(made).toMatchObject([{ set: { name: 'Åkeriet', place: 'Umeå' } }]),
    );
  });

  it('is waited for from the next field too', async () => {
    const { made, answer } = search({ id: 'c1', kind: 'company', name: 'Tallmo' });
    await begin(around(kinds), ['name', 'firm', 'place']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    await userEvent.type(await screen.findByPlaceholderText('Sök'), 'tallmo{Tab}');
    await waitFor(() => expect(screen.getByPlaceholderText('place')).toHaveFocus());
    await userEvent.keyboard(' C{Control>}{Enter}{/Control}');
    await waitFor(() => {
      answer();
      expect(made).toHaveLength(1);
    });
    expect(made).toMatchObject([
      { set: { name: 'Åkeriet', firm: 'c1', place: 'Umeå C' } },
    ]);
  });

  it('leaves the next letter a letter, for whoever goes on when the record could not be made', async () => {
    const { made, answer } = search({ id: 'c1', kind: 'company', name: 'Tallmo' });
    jest.spyOn(made, 'push').mockImplementation(() => {
      throw new Error('away');
    });
    await begin(around(kinds), ['name', 'firm']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    await userEvent.type(await screen.findByPlaceholderText('Sök'), 'tallmo');
    await make();
    await waitFor(() => {
      answer();
      expect(made.push).toHaveBeenCalled();
    });
    await userEvent.click(screen.getByLabelText('name'));
    await userEvent.keyboard('AB');
    expect(screen.getByRole('textbox')).toHaveValue('ÅkerietAB');
  });

  it('and is not there keeps the form open, with the keyboard where it was typed', async () => {
    const { made, answer } = search();
    await begin(around(kinds), ['name', 'firm', 'place']);
    await screen.findByRole('textbox');
    await userEvent.keyboard('Åkeriet{Tab}');
    const box = await screen.findByPlaceholderText('Sök');
    await userEvent.type(box, 'tallmo');
    await userEvent.dblClick(screen.getByRole('button', { name: /^Skapa/ }));
    await waitFor(() => {
      answer();
      expect(screen.getByText('Inga poster hittades')).toBeVisible();
      expect(box).toHaveAttribute('data-finds-nothing');
    });
    await waitFor(() => expect(box).toHaveFocus());
    await make();
    expect(box).toHaveValue('tallmo');
    expect(made).toEqual([]);
  });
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
  const first = serve(503, { code: 'busy', sentence: 'Wait.' });
  await begin(world);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet');
  await make();
  await screen.findByText('Wait.', undefined, { timeout: 5_000 });
  cleanup();

  const second = serve();
  await begin(world);
  await userEvent.click(await screen.findByText('Hämta det'));
  expect(await screen.findByText('Åkeriet')).toBeVisible();
  await make();
  await waitFor(() => expect(second).toHaveLength(1));
  expect(second).toMatchObject([[{ set: { name: 'Åkeriet', place: 'Umeå' } }]]);
  expect(second[0]).toEqual(first[0]);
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

it('has what was corrected since the first press, whatever a list has shown of the record meanwhile', async () => {
  const world = around([deal]);
  const first = serve(503, { code: 'busy', sentence: 'No answer.' });
  await begin(world);
  await userEvent.type(await screen.findByRole('textbox'), 'Åkeriet');
  await make();
  await screen.findByText('No answer.', undefined, { timeout: 5_000 });

  const [{ id }] = first[0];
  await userEvent.click(screen.getByLabelText('name'));
  await userEvent.type(await screen.findByRole('textbox'), ' Nord{Enter}');
  const shown = { id, name: 'Åkeriet', worked_out: 'Åkeriet i Umeå' };
  act(() => see(world.store, 'deal', [shown]));
  const second = serve();
  await make();
  await waitFor(() => expect(second).toHaveLength(1));
  const set = { name: 'Åkeriet Nord', place: 'Umeå' };
  expect(second[0]).toEqual([{ kind: 'deal', id, make: true, set }]);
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
  const form = store.get(formState.atomFamily({ instanceId: page }));
  form?.made.push({ kind: 'company', id: 'c1', values });
  const company = { id: 'c1', name: 'Varvet' };
  act(() => see(store, 'deal', [{ id: form?.id ?? '', company }]));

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
  const form = world.store.get(formState.atomFamily({ instanceId: page }));
  form?.made.push({ kind: 'company', id: 'c1', values });
  const company = { id: 'c1', name: 'Varvet' };
  act(() => see(world.store, 'deal', [{ id: form?.id ?? '', company }]));
  // That does not get through either.
  await make();
  await waitFor(() => expect(first).toHaveLength(6));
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

it('says in an empty box that one picks something there', async () => {
  await begin(undefined, ['name', 'sort', 'skills']);
  expect(screen.getAllByText('Välj')).toHaveLength(2);
});

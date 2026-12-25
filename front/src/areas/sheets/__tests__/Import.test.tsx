import { HelmetProvider } from '@dr.pogodin/react-helmet';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { type Change, scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import Import from '~/areas/sheets/Import';

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useParams: () => ({ kind: 'company' }),
}));

// Base UI forwards checkbox clicks to the input with a PointerEvent.
Object.assign(globalThis, {
  PointerEvent: globalThis.PointerEvent ?? MouseEvent,
});

/** What is sent to be saved. */
let sent: Change[] = [];
/** The box that a file is chosen in. */
let chosen: HTMLInputElement | undefined;

beforeEach(() => {
  sent = [];
  jest
    .spyOn(scope, 'act')
    .mockResolvedValue({ answer: { rows: [], rests: [] } } as never);
  jest.spyOn(scope, 'change').mockImplementation((async (all: Change[]) => {
    sent.push(...all);

    return {};
  }) as never);
});
afterEach(() => jest.restoreAllMocks());

const press = (name: string | RegExp) =>
  userEvent.click(screen.getByRole('button', { name }));

/** Chooses a file, and goes on to where the rows are looked at. */
const bring = async (...rows: string[]) => {
  const { World } = around([
    kind('company', [
      field('name'),
      field('domain', { type: 'web', one: true }),
      field('worth', { type: 'money' }),
    ]),
  ]);
  render(
    <HelmetProvider>
      <Import />
    </HelmetProvider>,
    { wrapper: World },
  );
  const text = rows.map((row) => `${row}\n`).join('');
  const bytes = new Uint8Array(Buffer.from(text)).buffer;
  chosen = screen.getByLabelText<HTMLInputElement>('Välj en fil');
  await userEvent.upload(
    chosen,
    Object.assign(new File([text], 'a.csv'), {
      arrayBuffer: async () => bytes,
    }),
  );
  await screen.findByText('Vilken rad har rubrikerna?');
};
const look = async () => {
  await press('Nästa');
  await press('Nästa');
  await screen.findByText('Det här kommer att sparas');
};
const names = () =>
  screen
    .getAllByRole('textbox', { name: /^name, / })
    .map((box) => (box as HTMLInputElement).value);
const rowOf = (name: string) =>
  within(screen.getByDisplayValue(name).closest('tr') as HTMLElement);

it('says the row that a line has in Excel, also below an empty one', async () => {
  await bring(
    'Kunder',
    '',
    'name;domain',
    'Fjäll;fjell.example',
    '',
    'Berg;n/a',
  );
  await userEvent.click(screen.getByRole('radio', { name: 'Rad 3' }));
  await look();
  expect(screen.getByRole('textbox', { name: 'name, 6' })).toHaveValue('Berg');
  await press('Spara 1 rader');
  expect(await screen.findByText('Rad 6')).toBeVisible();
});

it('makes no record of a row that says nothing in the columns that are used', async () => {
  await bring(
    'Nr;name;domain;worth.currency',
    '1;Fjäll;;SEK',
    'Kunder i norr;;;SEK',
    '3;;;',
  );
  await look();
  expect(
    screen.getAllByText('Det finns inget att spara på raden.'),
  ).toHaveLength(2);
  await press('Spara 1 rader');
  await screen.findByText('Importen är klar');
  expect(sent.map(({ set }) => set)).toEqual([{ name: 'Fjäll' }]);
  screen.getByText('Rad 4');
});

it('keeps a row whose only cell is emptied, so that it can be written anew', async () => {
  await bring('name;domain', 'fjell.example;', 'Berg;');
  await look();
  await userEvent.clear(screen.getByDisplayValue('fjell.example'));
  await userEvent.tab();
  await screen.findByText('Det finns inget att spara på raden.');
  await userEvent.type(
    screen.getByRole('textbox', { name: /^domain.*, 2$/ }),
    'fjell.example{Enter}',
  );
  await userEvent.click(
    await screen.findByRole('button', { name: 'Spara 2 rader' }),
  );
  await screen.findByText('Importen är klar');
  expect(sent[0].set).toEqual({ domain: 'fjell.example' });
});

it('shows all rows again when none is left that cannot be saved', async () => {
  await bring('name;domain', 'Fjäll;fjell.example', 'Berg;n/a');
  await look();
  await userEvent.click(screen.getByRole('checkbox'));
  expect(names()).toEqual(['Berg']);
  await userEvent.click(rowOf('Berg').getByRole('button'));
  await waitFor(() => expect(names()).toEqual(['Fjäll', 'Berg']));
});

it('takes a file again that has been mended under the same name', async () => {
  await bring('name', 'Fjäll');
  expect(chosen?.value).toBe('');
});

it('takes a row back that was left out by mistake', async () => {
  await bring('name', 'Fjäll', 'Berg');
  await look();
  await userEvent.click(
    rowOf('Fjäll').getByRole('button', { name: 'Ta inte med' }),
  );
  await screen.findByRole('button', { name: 'Spara 1 rader' });
  await userEvent.click(rowOf('Fjäll').getByRole('button', { name: 'Ta med' }));
  await press('Spara 2 rader');
  await screen.findByText('Importen är klar');
  expect(sent).toHaveLength(2);
});

it('leaves out no row of another heading for one that was left out before', async () => {
  await bring('name', 'Fjäll', 'Berg');
  await look();
  await userEvent.click(rowOf('Fjäll').getByRole('button'));
  await press('Tillbaka');
  await press('Tillbaka');
  await look();
  expect(screen.getByRole('button', { name: 'Spara 2 rader' })).toBeEnabled();
});

it('saves the second of two when the first is left out', async () => {
  await bring('name;domain', 'Fjäll;fjell.example', 'Fjäll AB;fjell.example');
  await look();
  screen.getByText('Samma post står två gånger i filen.');
  await userEvent.click(rowOf('Fjäll').getByRole('button'));
  await waitFor(() =>
    expect(
      screen.queryByText('Samma post står två gånger i filen.'),
    ).toBeNull(),
  );
  await press('Spara 1 rader');
  await screen.findByText('Importen är klar');
  expect(sent.map(({ set }) => set)).toEqual([
    { name: 'Fjäll AB', domain: 'fjell.example' },
  ]);
});

it('saves what was corrected last while the answer for another cell is on its way', async () => {
  await bring('name;domain', 'Fjäll;fjell.example', 'Berg;n/a');
  await look();
  let answer = () => {};
  jest.spyOn(scope, 'act').mockReturnValue(
    new Promise((resolve) => {
      answer = () => resolve({ answer: { rows: [], rests: [] } } as never);
    }) as never,
  );
  const correct = async (was: string, text: string) => {
    const box = screen.getByDisplayValue(was);
    await userEvent.clear(box);
    await userEvent.type(box, `${text}{Enter}`);
  };
  await correct('n/a', 'berg.example');
  await correct('Fjäll', 'Fjällen');
  answer();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Spara 2 rader' }),
  );
  await screen.findByText('Importen är klar');
  expect(sent.map(({ set }) => set)).toEqual([
    { name: 'Fjällen', domain: 'fjell.example' },
    { name: 'Berg', domain: 'berg.example' },
  ]);
});

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Find, scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { Cell } from '@/records/Cell';
import { LinkBlock } from '@/records/page/LinkedBlock';
import { see, seen } from '@/records/seen';

it('opens a field that is pressed beside its short value', async () => {
  const deal = kind('deal', [field('place')]);
  const { World } = around([deal]);
  const row = { id: 'd1', place: 'Umeå' };
  render(
    <Cell kind={deal} field={deal.fields[0]} row={row} place="page" isNamed />,
    { wrapper: World },
  );
  const beside = screen.getByText('Umeå').closest('[data-field]')
    ?.parentElement as HTMLElement;
  await userEvent.click(beside);

  expect(await screen.findByRole('textbox')).toHaveValue('Umeå');
});

it('leaves a value marked when somebody marks it and lets go beside it', () => {
  const deal = kind('deal', [field('place')]);
  const { World } = around([deal]);
  render(
    <Cell kind={deal} field={deal.fields[0]} row={{ id: 'd1', place: 'Umeå' }} place="page" isNamed />,
    { wrapper: World },
  );
  const value = screen.getByText('Umeå');
  window.getSelection()?.selectAllChildren(value);
  fireEvent.click(value.closest('[data-field]')?.parentElement as HTMLElement);

  expect(screen.queryByRole('textbox')).toBeNull();
  expect(window.getSelection()?.toString()).toBe('Umeå');
  window.getSelection()?.removeAllRanges();
});

it('chooses a record where none is linked yet, also beside the word that stands there', async () => {
  const company = kind('company', [field('name')]);
  const deal = kind('deal', [field('firm', { type: 'link', links: 'company' })]);
  const { World } = around([deal, company]);
  render(
    <LinkBlock
      block={{ id: 'b', type: 'field', field: 'firm' }}
      kind={deal}
      row={{ id: 'd1', firm: null }}
      field={deal.fields[0]}
    />,
    { wrapper: World },
  );
  const beside = screen.getByText('firm').closest('[data-field]')
    ?.parentElement as HTMLElement;
  await userEvent.click(beside);

  expect(await screen.findByPlaceholderText('Sök')).toHaveFocus();
});

it('has the fields of the one that has just been picked below its name', async () => {
  const company = kind('company', [field('name'), field('city')]);
  const deal = kind('deal', [field('firm', { type: 'link', links: 'company' })]);
  const { store, World } = around([deal, company]);
  const all = [
    { id: 'c1', name: 'Nordkraft', city: 'Umeå' },
    { id: 'c2', name: 'Sydkraft', city: 'Malmö' },
  ];
  const asked = jest.spyOn(scope, 'act').mockImplementation((async (
    _: string,
    { where }: Find,
  ) => ({
    answer: { rows: all.filter(({ id }) => id === where?.is), rests: [] },
  })) as unknown as typeof scope.act);
  const row = { id: 'moved', firm: { id: 'c1', name: 'Nordkraft' } };
  render(
    <LinkBlock
      block={{ id: 'b', type: 'field', field: 'firm' }}
      kind={deal}
      row={row}
      field={deal.fields[0]}
    />,
    { wrapper: World },
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Visa fält' }));
  expect(await screen.findByText('Umeå')).toBeVisible();
  // It has been picked, and the page has not been asked for anew.
  act(() => see(store, 'deal', [{ id: 'moved', firm: { id: 'c2', name: 'Sydkraft' } }]));
  await userEvent.click(await screen.findByRole('button', { name: 'Visa fält' }));
  expect(await screen.findByText('Malmö')).toBeVisible();
  expect(screen.queryByText('Umeå')).toBeNull();
  asked.mockRestore();
});

it('goes on to the next field with Tab, and has all that is typed at once', async () => {
  const deal = kind('deal', [
    field('place'),
    field('paid', { type: 'flag' }),
    field('street'),
  ]);
  const { World } = around([deal]);
  const row = { id: 'd1', place: 'Umeå' };
  const saved = jest
    .spyOn(scope, 'call')
    .mockResolvedValue({ answers: [{}], changes: [], later: [] } as never);
  render(
    <div data-page-of="d1">
      {deal.fields.map((one) => (
        <Cell key={one.name} kind={deal} field={one} row={row} place="page" isNamed />
      ))}
    </div>,
    { wrapper: World },
  );
  await userEvent.click(screen.getByText('Umeå'));
  await userEvent.type(await screen.findByRole('textbox'), ' C{Tab}');
  await userEvent.keyboard('Kungsgatan 1');
  await waitFor(() =>
    expect(screen.getByRole('textbox')).toHaveValue('Kungsgatan 1'),
  );
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('Umeå C'));
  expect(saved.mock.calls.map(([steps]) => steps)).toMatchObject([
    [{ with: { changes: [{ set: { place: 'Umeå C' } }] } }],
    [{ with: { changes: [{ set: { street: 'Kungsgatan 1' } }] } }],
  ]);
});

it.each([
  [
    'an address',
    { type: 'email', shown: { more: 'more' } },
    'asa@fjell.example',
    /^Lägg till/,
  ],
  ['data', { type: 'data' }, { size: 3 }, 'size'],
] as const)(
  'goes on with Tab over %s that is filled in, which opens without a box',
  async (_, how, value, opened) => {
    const person = kind('person', [
      field('place'),
      field('filled', how),
      field('more', { type: 'emails' }),
      field('street'),
    ]);
    const { World } = around([person]);
    const row = { id: 'p1', place: 'Umeå', filled: value, street: 'Storgatan 1' };
    render(
      <div data-page-of="p1">
        {['place', 'filled', 'street'].map((name) => (
          <Cell
            key={name}
            kind={person}
            field={person.fields.find((one) => one.name === name) ?? field(name)}
            row={row}
            place="page"
            isNamed
          />
        ))}
      </div>,
      { wrapper: World },
    );
    await userEvent.click(screen.getByText('Umeå'));
    await screen.findByRole('textbox');
    await userEvent.keyboard('{Tab}');
    expect(await screen.findByText(opened)).toBeVisible();
    await userEvent.keyboard('{Tab}');
    await waitFor(() =>
      expect(screen.getByRole('textbox')).toHaveValue('Storgatan 1'),
    );
  },
);

it('adds the number that is typed right after a Tab to those that are there', async () => {
  const person = kind('person', [
    field('place'),
    field('phone', { type: 'phone', country: 'SE', shown: { more: 'more_phones' } }),
    field('more_phones', { type: 'phones' }),
  ]);
  const { World } = around([person]);
  const row = { id: 'p1', place: 'Umeå', phone: '+46701234567' };
  const saved = jest
    .spyOn(scope, 'call')
    .mockResolvedValue({ answers: [{}], changes: [], later: [] } as never);
  render(
    <div data-page-of="p1">
      {person.fields.slice(0, 2).map((one) => (
        <Cell key={one.name} kind={person} field={one} row={row} place="page" isNamed />
      ))}
    </div>,
    { wrapper: World },
  );
  // The first time the box for a number is fetched, and after that it is there at once. Three keys come before the list has opened.
  for (const digits of ['08-123 456 78', '08-123 456 79']) {
    saved.mockClear();
    await userEvent.click(screen.getByText('Umeå'));
    await screen.findByRole('textbox');
    for (const key of ['Tab', ...digits.slice(0, 3)])
      fireEvent.keyDown(document.activeElement ?? document.body, {
        key,
        code: key,
      });
    await userEvent.keyboard(digits.slice(3));
    await waitFor(() => expect(screen.getByRole('textbox')).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(saved).toHaveBeenCalled());
    expect(saved.mock.calls[0][0]).toMatchObject([
      {
        with: {
          changes: [
            {
              set: {
                more_phones: expect.arrayContaining([
                  `+46${digits.slice(1).replace(/\D/g, '')}`,
                ]),
              },
            },
          ],
        },
      },
    ]);
    await userEvent.keyboard('{Escape}');
  }
});

it('shows and opens what somebody has just typed, before the server has answered', async () => {
  const deal = kind('deal', [
    field('amount', { type: 'money' }),
    field('won', { type: 'flag' }),
  ]);
  const { store, World } = around([deal]);
  // The page goes on with the row that it was given until it has been asked for anew.
  const row = { id: 'typed', amount: { amount: 100, currency: 'SEK' }, won: false };
  see(store, 'deal', [row]);
  const saved = jest
    .spyOn(scope, 'call')
    .mockReturnValue(new Promise(() => {}));
  saved.mockClear();
  render(
    <>
      {deal.fields.map((one) => (
        <Cell key={one.name} kind={deal} field={one} row={row} place="page" isNamed />
      ))}
    </>,
    { wrapper: World },
  );
  await userEvent.click(screen.getByText(/100/));
  await userEvent.clear(await screen.findByRole('textbox'));
  await userEvent.type(screen.getByRole('textbox'), '250{Enter}');
  await userEvent.click(await screen.findByText(/250/));
  expect(await screen.findByRole('textbox')).toHaveValue('250');
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
  expect(seen(store, 'typed')?.amount).toEqual({ amount: 250, currency: 'SEK' });

  const flag = document.querySelector('[data-field="won"]') as HTMLElement;
  await userEvent.click(flag);
  await userEvent.click(flag);
  expect(seen(store, 'typed')?.won).toBe(false);
  expect(saved.mock.calls.map(([steps]) => steps)).toMatchObject([
    [{ with: { changes: [{ set: { amount: { amount: 250 } } }] } }],
  ]);
});

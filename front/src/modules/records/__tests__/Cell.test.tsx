import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { Cell } from '@/records/Cell';
import { LinkBlock } from '@/records/page/LinkedBlock';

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
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('Umeå'));
  expect(saved.mock.calls.map(([steps]) => steps)).toMatchObject([
    [{ with: { changes: [{ set: { place: 'Umeå C' } }] } }],
    [{ with: { changes: [{ set: { street: 'Kungsgatan 1' } }] } }],
  ]);
});

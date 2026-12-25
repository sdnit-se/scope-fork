import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { around, field, kind } from '@/records/__tests__/cell';
import { Cell } from '@/records/Cell';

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

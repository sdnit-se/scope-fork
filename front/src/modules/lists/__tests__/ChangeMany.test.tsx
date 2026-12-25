import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { ChangeMany } from '@/lists/many/ChangeMany';
import { targetState } from '@/lists/many/target';
import { around, field, kind } from '@/records/__tests__/cell';

const deal = kind('deal', [
  field('hours', { type: 'number' }),
  field('company', { type: 'link', links: 'company' }),
]);

const show = () => {
  const { store, World } = around([deal, kind('company', [field('name')])]);
  store.set(targetState, { kind: 'deal', ids: ['a', 'b'], trashed: false, count: 2 });
  render(<ChangeMany />, { wrapper: World });
  const cell = (words: string) => screen.getByText(words).parentElement?.querySelector('[data-edits]') as HTMLElement;
  return { cell, button: () => screen.getByRole('button', { name: /^Uppdatera/ }) };
};

it('changes them by the button also while the box is still open', async () => {
  const change = jest.spyOn(scope, 'change').mockResolvedValue({ id: '', changes: [], later: [], answer: { touched: 2 } } as never);
  const { cell, button } = show();
  expect(button()).toBeDisabled();
  await userEvent.click(cell('hours'));
  await userEvent.keyboard('1 250,5');
  await userEvent.click(button());
  await waitFor(() =>
    expect(change).toHaveBeenCalledWith([
      { kind: 'deal', where: { field: 'id', is: ['a', 'b'] }, set: { hours: 1250.5 } },
    ], expect.anything()),
  );
});

it('changes nothing while what is typed cannot be read', async () => {
  const change = jest.spyOn(scope, 'change').mockClear();
  const { cell, button } = show();
  await userEvent.click(cell('hours'));
  await userEvent.keyboard('50 säckar');
  await userEvent.click(button());
  expect(screen.getByRole('alert')).toBeVisible();
  expect(change).not.toHaveBeenCalled();
});

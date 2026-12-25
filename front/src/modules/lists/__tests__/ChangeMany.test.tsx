import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { ChangeMany } from '@/lists/many/ChangeMany';
import { targetState } from '@/lists/many/target';
import { around, field, kind } from '@/records/__tests__/cell';

// It fetches its library when it shows, which nothing here can.
jest.mock('@/ui/input/components/internal/date/components/DatePickerCalendar', () => ({ DatePickerCalendar: () => null }));

const deal = kind('deal', [
  field('hours', { type: 'number' }),
  field('company', { type: 'link', links: 'company' }),
  field('stage', { type: 'choice', choices: [{ is: 'offer', words: 'Offert' }] }),
  field('closes', { type: 'date' }),
  field('skills', { type: 'choices', choices: [{ is: 'blood', words: 'Blood' }, { is: 'rust', words: 'Rust' }] }),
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

it('changes them at the first press while a list of several choices is open', async () => {
  const change = jest.spyOn(scope, 'change').mockResolvedValue({ id: '', changes: [], later: [], answer: { touched: 2 } } as never);
  const { cell, button } = show();
  await userEvent.click(cell('skills'));
  await userEvent.click(await screen.findByText('Blood'));
  await userEvent.click(button());
  await waitFor(() => expect(change).toHaveBeenCalledWith([expect.objectContaining({ set: { skills: ['blood'] } })], expect.anything()));
});

it.each(['hours', 'skills', 'company', 'stage', 'closes'])('empties %s on none of them when its box is only opened', async (name) => {
  const change = jest.spyOn(scope, 'change').mockClear();
  const { cell, button } = show();
  await userEvent.click(cell(name));
  await userEvent.click(button());
  await userEvent.click(button());
  await userEvent.click(cell(name));
  await userEvent.keyboard('{Tab}');
  expect(screen.queryByText('Tom')).toBeNull();
  expect(change).not.toHaveBeenCalled();
});

it.each([
  ['company', 'Inget valt'],
  ['stage', 'Inget valt'],
  ['closes', 'Rensa'],
])('empties %s on all of them when somebody presses %s in its box', async (name, nothing) => {
  const change = jest.spyOn(scope, 'change').mockResolvedValue({ id: '', changes: [], later: [], answer: { touched: 2 } } as never);
  const { cell, button } = show();
  await userEvent.click(cell(name));
  await userEvent.click(await screen.findByText(nothing));
  expect(cell(name)).toHaveTextContent('Tom');
  await userEvent.click(button());
  await waitFor(() => expect(change).toHaveBeenCalledWith([expect.objectContaining({ set: { [name]: null } })], expect.anything()));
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

it.each([
  ['stage', 'off', { stage: 'offer' }],
  ['stage', 'inget', { stage: null }],
  ['skills', 'blo', { skills: ['blood'] }],
])('has the %s whose word was typed when the button is pressed', async (name, typed, set) => {
  const change = jest.spyOn(scope, 'change').mockClear().mockResolvedValue({ id: '', changes: [], later: [], answer: { touched: 2 } } as never);
  const { cell, button } = show();
  await userEvent.click(cell('hours'));
  await userEvent.keyboard('5{Enter}');
  await userEvent.click(cell(name));
  await userEvent.type(await screen.findByRole('searchbox'), typed);
  await userEvent.dblClick(button());
  await waitFor(() => expect(change).toHaveBeenCalledWith([expect.objectContaining({ set: { hours: 5, ...set } })], expect.anything()));
  expect(change).toHaveBeenCalledTimes(1);
});

it('changes nothing while a word stands there that no choice goes by', async () => {
  const change = jest.spyOn(scope, 'change').mockClear();
  const { cell, button } = show();
  await userEvent.click(cell('hours'));
  await userEvent.keyboard('5{Enter}');
  await userEvent.click(cell('stage'));
  await userEvent.type(await screen.findByRole('searchbox'), 'offa');
  await userEvent.dblClick(button());
  expect(screen.getByRole('searchbox')).toHaveValue('offa');
  expect(change).not.toHaveBeenCalled();
});

import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { ChangeMany } from '@/lists/many/ChangeMany';
import { useMany } from '@/lists/many/useMany';
import { targetState } from '@/lists/many/target';
import { around, field, kind } from '@/records/__tests__/cell';

it('writes a name that is worked out in the field that it comes from', async () => {
  const note = kind('note', [field('heading'), { ...field('title', { shown: { through: 'heading' }, sets: false }) }]);
  const changed = jest.spyOn(scope, 'change').mockResolvedValue({ id: 'call', changes: [], later: [], answer: { touched: 2 } });
  const { World } = around([note]);
  const { result } = renderHook(() => useMany(), { wrapper: World });
  await act(async () => void (await result.current.set({ kind: 'note', ids: ['a', 'b'], trashed: false, count: 2 }, { title: 'The boats' })));
  expect(changed).toHaveBeenCalledWith([expect.objectContaining({ kind: 'note', set: { heading: 'The boats' } })], expect.anything());
});

it('empties a number with the further ones, and offers no text that has an editor of its own', async () => {
  const task = kind('task', [
    field('name'),
    field('body', { type: 'prose' }),
    field('blocks', { type: 'prose' }),
    field('phone', { type: 'phone', shown: { more: 'phones' } }),
    field('phones', { type: 'phones' }),
  ]);
  const changed = jest.spyOn(scope, 'change').mockResolvedValue({ id: 'call', changes: [], later: [], answer: { touched: 2 } });
  const { store, World } = around([task]);
  store.set(targetState, { kind: 'task', ids: ['a', 'b'], where: { field: 'id', is: ['a', 'b'] }, trashed: false, count: 2 });
  render(<ChangeMany />, { wrapper: World });
  expect(screen.queryByText('body')).toBeNull();
  expect(screen.queryByText('blocks')).toBeNull();
  await userEvent.click(screen.getAllByLabelText('Töm fältet').at(-1)!);
  await userEvent.click(screen.getByRole('button', { name: 'Uppdatera 2 poster' }));
  expect(changed).toHaveBeenCalledWith([expect.objectContaining({ kind: 'task', set: { phone: null, phones: null } })], expect.anything());
});

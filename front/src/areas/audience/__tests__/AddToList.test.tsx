import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { targetState } from '@/lists/many/target';
import { around, field, kind } from '@/records/__tests__/cell';
import AddToList from '~/areas/audience/AddToList';

afterEach(() => jest.restoreAllMocks());

it('makes one list of all presses on the same words, says which one is picked, and puts them on that one', async () => {
  const made: { id: string; name: string }[] = [];
  jest.spyOn(scope, 'call').mockImplementation((async (
    steps: { do: string; with: { changes?: { id: string; set: { name: string } }[] } }[],
  ) => {
    for (const { with: given } of steps)
      made.push(...(given.changes ?? []).map(({ id, set }) => ({ id, name: set.name })));

    return {
      id: '',
      changes: [],
      later: [],
      answers: steps.map((step) => (step.do === 'search' ? { hits: [] } : { rows: [] })),
    };
  }) as never);
  const act = jest.spyOn(scope, 'act').mockResolvedValue({ answer: { touched: 2 } } as never);
  const { store, World } = around([kind('list', [field('name')])]);
  store.set(targetState, {
    kind: 'person',
    ids: ['a', 'b'],
    where: { field: 'id', is: ['a', 'b'] },
    trashed: false,
    count: 2,
  });
  render(<AddToList />, { wrapper: World });
  await userEvent.type(await screen.findByRole('textbox'), 'Spring');
  await userEvent.dblClick(await screen.findByText('Lägg till ny'));
  expect(await screen.findByText('Spring')).toBeInTheDocument();
  // As long after the first that it is no double click any more.
  await new Promise((done) => setTimeout(done, 750));
  await userEvent.click(screen.getByText('Lägg till ny'));
  expect(made.map(({ name }) => name)).toEqual(['Spring']);
  await userEvent.click(screen.getByRole('button', { name: 'Lägg till på listan' }));
  await waitFor(() =>
    expect(act).toHaveBeenCalledWith('list.add', expect.objectContaining({ list: made[0].id })),
  );
});

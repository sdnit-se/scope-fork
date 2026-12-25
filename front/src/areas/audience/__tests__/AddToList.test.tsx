import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { targetState } from '@/lists/many/target';
import { around, field, kind } from '@/records/__tests__/cell';
import AddToList from '~/areas/audience/AddToList';

afterEach(() => jest.restoreAllMocks());

it('makes one list of two presses, and shows that it is the one that is picked', async () => {
  const made: string[] = [];
  jest.spyOn(scope, 'call').mockImplementation((async (
    steps: { do: string; with: { changes?: { set: { name: string } }[] } }[],
  ) => {
    for (const { with: given } of steps)
      made.push(...(given.changes ?? []).map(({ set }) => set.name));

    return {
      id: '',
      changes: [],
      later: [],
      answers: steps.map((step) => (step.do === 'search' ? { hits: [] } : { rows: [] })),
    };
  }) as never);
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
  await waitFor(() =>
    expect(screen.getByRole('option', { name: /Spring/ })).toHaveAttribute(
      'aria-selected',
      'true',
    ),
  );
  expect(made).toEqual(['Spring']);
  expect(screen.queryByText('Inga poster hittades')).toBeNull();
});

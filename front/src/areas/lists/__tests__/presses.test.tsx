import { renderHook } from '@testing-library/react';

import { useListOf } from '@/lists/useList';
import { listHere } from '@/lists/many/target';
import { viewOf } from '@/lists/view';
import { around, field, kind } from '@/records/__tests__/cell';
import { useMake } from '~/areas/lists/presses';

const begin = jest.fn();
jest.mock('@/records/useBegin', () => ({ useBegin: () => begin }));

const stage = field('stage', {
  type: 'choice',
  choices: [{ is: 'first' }, { is: 'lost' }],
});
const deal = kind('deal', [field('name'), field('city'), stage]);

it('begins a record with what the list is set to ask, and with nothing of the words looked for or of a column that is hidden', () => {
  const { store, World } = around([deal]);
  const view = viewOf({
    id: 'v',
    name: 'All',
    looks: 'board',
    ask: { kind: 'deal', where: { field: 'city', is: ['Lund'] } },
    groups: { by: 'stage', shown: ['lost'] },
  });
  const { result } = renderHook(
    () => ({
      list: useListOf('place', deal, [view], view),
      make: useMake(),
    }),
    { wrapper: World },
  );
  const { place, where, trashed, order } = result.current.list;
  expect(where).toEqual({
    all: [
      { field: 'city', is: ['Lund'] },
      { field: 'stage', is: ['lost'] },
    ],
  });
  store.set(listHere, {
    place,
    kind: deal,
    where,
    trashed,
    order,
    count: 0,
    columns: [],
    asks: result.current.list.view.ask.where,
    view: 'v',
  });
  void result.current.make();
  expect(begin).toHaveBeenCalledWith('deal', { city: 'Lund' });
});

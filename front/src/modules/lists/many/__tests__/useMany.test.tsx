import { act, renderHook, screen } from '@testing-library/react';
import { scope } from 'scope';

import { useMany } from '@/lists/many/useMany';
import { around, field, kind } from '@/records/__tests__/cell';

const ids = Array.from({ length: 400 }, (_, n) => `deal ${n}`);
const where = { field: 'id', is: ids };

it.each([
  ['set', { where, set: { stage: 'lost' } }],
  ['trash', { where: { all: [where, { field: 'trashed_at', empty: true }] }, trash: true }],
  ['restore', { where: { all: [where, { field: 'trashed_at', empty: false }] }, trash: false }],
] as const)('does %s to some hundreds in one change, and says how many there were', async (does, change) => {
  const changed = jest.spyOn(scope, 'change').mockResolvedValue({ id: 'call', changes: [], later: [], answer: { touched: 399 } });
  const { World } = around([kind('deal', [field('name')])]);
  const { result } = renderHook(() => useMany(), { wrapper: World });
  await act(async () => {
    await result.current[does]({ kind: 'deal', ids, where, trashed: false, count: ids.length }, { stage: 'lost' });
  });
  expect(changed).toHaveBeenCalledWith([{ kind: 'deal', ...change }], {});
  expect(screen.getByText(/^399 poster/)).toBeVisible();
});

it('deletes for good a hundred at a time, each hundred as one thing to do', async () => {
  const erased = jest.spyOn(scope, 'act').mockResolvedValue({ answer: { touched: 100 } } as never);
  const { World } = around([kind('deal', [field('name')])]);
  const { result } = renderHook(() => useMany(), { wrapper: World });
  const some = ids.slice(0, 130);
  await act(async () => {
    await result.current.erase({ kind: 'deal', ids: some, where, trashed: true, count: 130 });
  });
  expect(erased.mock.calls).toEqual([
    ['erase', { id: some[0], also: some.slice(1, 100) }],
    ['erase', { id: some[100], also: some.slice(101) }],
  ]);
  expect(screen.getByText(/^130 poster/)).toBeVisible();
});

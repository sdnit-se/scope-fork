import { act, renderHook, screen } from '@testing-library/react';
import { scope } from 'scope';

import { useMany } from '@/lists/many/useMany';
import { around, field, kind } from '@/records/__tests__/cell';

const ids = Array.from({ length: 2500 }, (_, n) => `deal ${n}`);
const where = { field: 'id', is: ids };

it.each([
  ['set', { where, set: { stage: 'lost' } }],
  ['trash', { where: { all: [where, { field: 'trashed_at', empty: true }] }, trash: true }],
  ['restore', { where: { all: [where, { field: 'trashed_at', empty: false }] }, trash: false }],
] as const)('does %s to thousands in one change, and says how many there were', async (does, change) => {
  const changed = jest.spyOn(scope, 'change').mockResolvedValue({ id: 'call', changes: [], later: [], answer: { touched: 2499 } });
  const { World } = around([kind('deal', [field('name')])]);
  const { result } = renderHook(() => useMany(), { wrapper: World });
  await act(async () => {
    await result.current[does]({ kind: 'deal', ids, where, trashed: false, count: ids.length }, { stage: 'lost' });
  });
  expect(changed).toHaveBeenCalledWith([{ kind: 'deal', ...change }]);
  expect(screen.getByText(/^2[\s ]?499 poster/)).toBeVisible();
});

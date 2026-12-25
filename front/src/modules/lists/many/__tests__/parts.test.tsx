import { act, renderHook } from '@testing-library/react';
import { type Change, type Find, scope } from 'scope';

import { useMany } from '@/lists/many/useMany';
import { around, field, kind } from '@/records/__tests__/cell';

const mockSaid: { text: string; takeBack?: () => unknown }[] = [];
jest.mock('@/lists/useSay', () => ({ useSay: () => (text: string, takeBack?: () => unknown) => mockSaid.push({ text, takeBack }) }));

const person = kind('person', [field('name')]);
const everybody = { kind: 'person', trashed: false };

/** So many people, of whom the server takes some at a time. It has nothing done after `most` of them. */
const serve = (count: number, most = Infinity) => {
  const done: { changes: Change[]; part_of?: string }[] = [];
  const undone: string[] = [];
  jest.spyOn(scope, 'act').mockImplementation((async (does: string, ask: Find & { call: string }) => {
    if (does === 'undo') undone.push(ask.call);
    const from = Number(ask.after ?? -1) + 1;
    return { answer: { rows: Array.from({ length: Math.min(2000, count - from) }, (_, n) => ({ id: String(from + n) })) } };
  }) as unknown as typeof scope.act);
  jest.spyOn(scope, 'change').mockImplementation((async (changes: Change[], how: { part_of?: string }) => {
    if (done.length * 500 >= most) throw new Error('away');
    const ids = (changes[0].where?.is ?? changes[0].where?.all?.[0].is) as string[] | undefined;
    done.push({ changes, part_of: how.part_of });
    return { id: `call ${done.length}`, answer: { touched: ids?.length ?? count } };
  }) as unknown as typeof scope.change);
  return { done, undone };
};
const start = () => renderHook(() => useMany(), { wrapper: around([person]).World }).result.current;

afterEach(() => jest.restoreAllMocks());

it('changes a few in one call, and very many in parts, all of which one press takes back', async () => {
  const few = serve(40);
  const { set } = start();
  await act(async () => void (await set({ ...everybody, count: 40 }, { title: 'VD' })));
  expect(few.done).toEqual([{ changes: [{ kind: 'person', where: { field: 'id', is: Array.from({ length: 40 }, (_, n) => String(n)) }, set: { title: 'VD' } }], part_of: undefined }]);

  const { done, undone } = serve(2600);
  await act(async () => void (await set({ ...everybody, count: 2600 }, { title: 'VD' })));
  expect(done.map(({ changes }) => (changes[0].where?.is as string[]).length)).toEqual([500, 500, 500, 500, 500, 100]);
  expect(new Set(done.flatMap(({ changes }) => changes[0].where?.is as string[])).size).toBe(2600);
  expect(new Set(done.map(({ part_of }) => part_of)).size).toBe(1);
  expect(mockSaid.at(-1)?.text).toMatch(/^2\D?600 /);
  await act(async () => void (await mockSaid.at(-1)?.takeBack?.()));
  expect(undone).toEqual(['call 6', 'call 5', 'call 4', 'call 3', 'call 2', 'call 1']);
});

it('says how many it came to when it cannot go on, and takes those back', async () => {
  const { undone } = serve(2000, 1000);
  const { trash } = start();
  await act(async () => void (await trash({ ...everybody, count: 2000 })));
  expect(mockSaid.at(-1)?.text).toMatch(/^1\D?000 /);
  await act(async () => void (await mockSaid.at(-1)?.takeBack?.()));
  expect(undone).toEqual(['call 2', 'call 1']);
});

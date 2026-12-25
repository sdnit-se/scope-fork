import { act, renderHook, waitFor } from '@testing-library/react';
import { scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { useRow } from '@/records/seen';

afterEach(() => jest.restoreAllMocks());

it('has a record all the while that it goes to the trash, since somebody may be writing on its page', async () => {
  let isTrashed = false;
  jest.spyOn(scope, 'call').mockImplementation(async (steps) => {
    const { trashed = false } = (steps[0].with ?? {}) as { trashed?: boolean };
    const row = { id: 'c1', name: 'Nordkraft', trashed_at: isTrashed ? 'now' : null };

    return {
      answers: [{ rows: trashed === isTrashed ? [row] : [], rests: [] }],
    } as never;
  });
  jest.spyOn(scope, 'act').mockImplementation(((name: string, input: object) =>
    scope
      .call([{ do: name, with: input }])
      .then(({ answers }) => ({ answer: answers[0] }))) as never);
  const again: (() => Promise<void>)[] = [];
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    show: (answer: unknown) => void,
  ) => {
    const go = () => ask().then(show);
    again.push(go);
    void go();

    return () => {};
  }) as never);

  const seen: unknown[] = [];
  const { World } = around([kind('company', [field('name')])]);
  renderHook(() => seen.push(useRow('company', 'c1', ['name']).row), {
    wrapper: World,
  });
  await waitFor(() => expect(seen.at(-1)).toMatchObject({ trashed_at: null }));
  const before = seen.length;

  isTrashed = true;
  await act(() => again[0]());
  await waitFor(() => expect(seen.at(-1)).toMatchObject({ trashed_at: 'now' }));
  expect(seen.slice(before).filter((row) => !row)).toEqual([]);
});

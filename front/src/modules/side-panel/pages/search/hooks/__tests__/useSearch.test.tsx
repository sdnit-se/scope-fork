import { renderHook, waitFor } from '@testing-library/react';
import { Provider } from 'jotai';
import { type PropsWithChildren } from 'react';
import { Refused, scope } from 'scope';

import { useSearch } from '@/side-panel/pages/search/hooks/useSearch';
import { fill } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { KNOWN } from '~/testing/known';

const hook = (words: string, only?: string) =>
  renderHook(({ said }) => useSearch(said, only), {
    initialProps: { said: words },
    wrapper: ({ children }: PropsWithChildren) => (
      <Provider store={jotaiStore}>{children}</Provider>
    ),
  });
const HIT = { id: 'one', kind: 'company', name: 'Fjell Hull' };

beforeEach(async () => {
  resetJotaiStore();
  await fill(KNOWN);
});
afterEach(() => jest.restoreAllMocks());

it('shows the latest records until somebody types', async () => {
  const call = jest
    .spyOn(scope, 'call')
    .mockImplementation(
      async (asks: unknown) =>
        ({ answers: (asks as unknown[]).map(() => ({ rows: [] })) }) as never,
    );
  const act = jest.spyOn(scope, 'act');
  const { result } = hook('');

  await waitFor(() => expect(result.current.isLooking).toBe(false));
  expect(act).not.toHaveBeenCalled();
  expect(call.mock.calls[0][0]).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        do: 'find',
        with: expect.objectContaining({ kind: 'company', limit: 5 }),
      }),
    ]),
  );
});

it('asks once people pause, and only for the kind they chose', async () => {
  const act = jest
    .spyOn(scope, 'act')
    .mockResolvedValue({ answer: { hits: [HIT] } } as never);
  const { result } = hook(' fjell ', 'company');

  await waitFor(() => expect(result.current.hits).toEqual([HIT]));
  expect(act).toHaveBeenCalledTimes(1);
  expect(act).toHaveBeenCalledWith('search', {
    words: 'fjell',
    kinds: ['company'],
    limit: 30,
  });
  expect(result.current.isLooking).toBe(false);
});

it('keeps the hits on screen while it looks for the next word', async () => {
  const act = jest
    .spyOn(scope, 'act')
    .mockResolvedValue({ answer: { hits: [HIT] } } as never);
  const { result, rerender } = hook('fjell', 'company');
  await waitFor(() => expect(result.current.hits).toEqual([HIT]));

  act.mockReturnValue(new Promise(() => {}) as never);
  rerender({ said: 'fjell h' });
  await waitFor(() => expect(act).toHaveBeenCalledTimes(2));
  expect(result.current.hits).toEqual([HIT]);
  expect(result.current.isLooking).toBe(true);
});

it('finds nobody among what was found for all kinds when no answer comes for the one that was chosen', async () => {
  const act = jest
    .spyOn(scope, 'act')
    .mockResolvedValue({ answer: { hits: [HIT] } } as never);
  const { result, rerender } = renderHook(
    ({ only }: { only: string | null }) => useSearch('fjell', only),
    {
      initialProps: { only: null as string | null },
      wrapper: ({ children }: PropsWithChildren) => (
        <Provider store={jotaiStore}>{children}</Provider>
      ),
    },
  );
  await waitFor(() => expect(result.current.hits).toEqual([HIT]));

  let fail = () => {};
  act.mockReturnValue(
    new Promise((_, no) => (fail = () => no(new TypeError('gone')))) as never,
  );
  rerender({ only: 'person' });
  expect(result.current.isLooking).toBe(true);
  await waitFor(() => expect(act).toHaveBeenCalledTimes(2));
  fail();
  await waitFor(() => expect(result.current.sorry).toBeDefined());
  expect(result.current.hits).toEqual([]);
});

it('says why when the server refuses', async () => {
  jest
    .spyOn(scope, 'act')
    .mockRejectedValue(new Refused({ code: 'unknown', sentence: 'No such kind of record.' }));
  const { result } = hook('fjell', 'company');

  await waitFor(() =>
    expect(result.current.sorry).toBe('No such kind of record.'),
  );
  expect(result.current.isLooking).toBe(false);
});

import { act, renderHook, waitFor } from '@testing-library/react';
import { scope, useAnswer } from 'scope';

it('says no more that nobody answers once somebody has, also when the answer is the same', async () => {
  jest.useFakeTimers({ advanceTimers: true });
  let breaks: () => void = () => {};
  globalThis.fetch = jest
    .fn()
    .mockReturnValueOnce(new Promise((line) => (breaks = () => line({ ok: false, status: 503 }))))
    .mockReturnValue(new Promise(() => {}));
  const ask = jest.fn(async () => ({ unread: 2, rests: ['task'] }));
  const { result, unmount } = renderHook(() => useAnswer(ask, 'inbox'));
  await waitFor(() => expect(result.current.answer).toMatchObject({ unread: 2 }));

  // The line breaks and is asked for again, and so is what stands open, while nobody is there.
  ask.mockRejectedValueOnce(new Error('nobody there'));
  breaks();
  await waitFor(() => expect(result.current.sorry).toBeDefined());

  await act(() => jest.advanceTimersByTimeAsync(5_000));
  await waitFor(() => expect(result.current.sorry).toBeUndefined());
  expect(result.current.answer).toMatchObject({ unread: 2 });
  unmount();
  jest.useRealTimers();
});

it.each([
  ['at once, as while the server starts', 0, 3],
  ['after it had worked for long, as on too much at once', 2_500, 1],
])('sends a call that was refused as busy %s', async (_, took, times) => {
  jest.useFakeTimers();
  globalThis.fetch = jest.fn(async () => {
    jest.setSystemTime(Date.now() + took);

    return { ok: false, status: 503, json: async () => ({ code: 'busy', sentence: 'Wait.' }) };
  }) as never;

  const refused = expect(scope.act('undo', { call: 'call 1' })).rejects.toThrow();
  await jest.advanceTimersByTimeAsync(2_000);
  await refused;
  expect(globalThis.fetch).toHaveBeenCalledTimes(times);
  jest.useRealTimers();
});

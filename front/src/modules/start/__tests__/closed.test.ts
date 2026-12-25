import { act, renderHook, waitFor } from '@testing-library/react';
import { Refused, useAnswer } from 'scope';

it('takes from an open screen what has been closed to whoever looks, and leaves what stands there when nobody answers', async () => {
  jest.useFakeTimers({ advanceTimers: true });
  // Each line breaks when it is told to, and all that stands open is asked for again.
  const lines: (() => void)[] = [];
  globalThis.fetch = jest.fn(() => new Promise((line) => lines.push(() => line({ ok: false, status: 503 })))) as never;
  const ask = jest.fn(async () => ({ notes: ['what only some may read'], rests: ['holds'] }));
  const { result, unmount } = renderHook(() => useAnswer(ask, 'notes'));
  await waitFor(() => expect(result.current.answer).toBeDefined());
  await waitFor(() => expect(lines).toHaveLength(1));

  ask.mockRejectedValue(new Error('nobody there'));
  lines[0]();
  await waitFor(() => expect(result.current.sorry).toBeDefined());
  expect(result.current.answer).toBeDefined();

  ask.mockRejectedValue(new Refused({ code: 'forbidden', sentence: 'Your role has not been given sealed.read.' }));
  await act(() => jest.advanceTimersByTimeAsync(6_000));
  await waitFor(() => expect(result.current.answer).toBeUndefined());
  expect(result.current.sorry).toBeDefined();
  unmount();
  jest.useRealTimers();
});

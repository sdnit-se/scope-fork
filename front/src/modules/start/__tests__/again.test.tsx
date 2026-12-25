import { act, renderHook, waitFor } from '@testing-library/react';
import { useAnswer } from 'scope';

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

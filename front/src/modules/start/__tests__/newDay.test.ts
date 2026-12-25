import { waitFor } from '@testing-library/react';
import { scope } from 'scope';

it('shows everything anew on the first morning after a computer has slept, also what is the same', async () => {
  jest.useFakeTimers({ now: new Date('2026-12-30T16:30'), advanceTimers: true });
  globalThis.TextDecoderStream ??= class {} as typeof TextDecoderStream;
  const lines: (() => void)[] = [];
  // Each line says something at once, and then nothing until it breaks.
  const line = () => {
    const read = jest
      .fn()
      .mockResolvedValueOnce({ value: ':\n\n' })
      .mockReturnValue(new Promise((_, broken) => lines.push(() => broken(new Error('gone')))));
    return { ok: true, body: { pipeThrough: () => ({ getReader: () => ({ read }) }) } };
  };
  globalThis.fetch = jest.fn(async () => line()) as unknown as typeof fetch;
  const ask = jest.fn(async () => ({ rests: ['task'], due: 'today' }));
  const show = jest.fn();
  const stop = scope.watch(ask, show);
  await waitFor(() => expect(lines).toHaveLength(1));

  // A line that breaks on the same day has missed nothing that the server does not tell.
  lines[0]();
  await waitFor(() => expect(lines).toHaveLength(2));
  expect(ask).toHaveBeenCalledTimes(1);

  jest.setSystemTime(new Date('2027-01-04T08:00'));
  lines[1]();
  await waitFor(() => expect(show).toHaveBeenCalledTimes(2));
  expect(ask).toHaveBeenCalledTimes(2);
  stop();
  jest.useRealTimers();
});

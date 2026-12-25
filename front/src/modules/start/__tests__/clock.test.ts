import { waitFor } from '@testing-library/react';
import { scope } from 'scope';

it('asks again each minute what goes by the time alone, and nothing else', async () => {
  jest.useFakeTimers({ now: new Date('2026-12-28T08:59:30'), advanceTimers: true });
  globalThis.TextDecoderStream ??= class {} as typeof TextDecoderStream;
  let says: () => void = () => {};
  const read = jest.fn(() => new Promise((said) => (says = () => said({ value: ':\n\n' }))));
  const asked: string[] = [];
  globalThis.fetch = jest.fn(async (address, how) => {
    if (String(address).includes('/live')) return { ok: true, body: { pipeThrough: () => ({ getReader: () => ({ read }) }) } };
    const { steps } = JSON.parse(how?.body as string);
    asked.push(steps[0].with.kind);

    return { ok: true, status: 200, json: async () => ({ answers: [{ rows: [], rests: [steps[0].with.kind, ...(steps[0].with.kind === 'mailing' ? ['clock'] : [])] }] }) };
  }) as unknown as typeof fetch;
  const stops = (['mailing', 'draft'] as const).map((kind) => scope.watch(() => scope.find(kind, { fields: ['name'] }), () => undefined));
  await waitFor(() => expect(asked).toHaveLength(2));
  const heard = async (at: string) => {
    jest.setSystemTime(new Date(at));
    const before = read.mock.calls.length;
    says();
    await waitFor(() => expect(read.mock.calls.length).toBeGreaterThan(before));
  };

  await waitFor(() => expect(read).toHaveBeenCalled());
  await heard('2026-12-28T08:59:50');
  expect(asked).toEqual(['mailing', 'draft']);

  await heard('2026-12-28T09:00:10');
  await waitFor(() => expect(asked).toEqual(['mailing', 'draft', 'mailing']));
  stops.forEach((stop) => stop());
  jest.useRealTimers();
});

import { connect } from 'scope';

/** A page with one question that rests on letters. `says` is what the server tells it, and `now` what the server would answer. */
const page = () => {
  const lines: string[] = [];
  let heard: () => void = () => {};
  const server = { now: 0, asked: 0 };
  const read = () =>
    new Promise((said) => {
      heard = () => lines.length > 0 && said({ value: lines.splice(0).join('') });
      heard();
    });
  globalThis.TextDecoderStream ??= class {} as typeof TextDecoderStream;
  globalThis.fetch = jest.fn(async (address) =>
    String(address).includes('/live')
      ? { ok: true, body: { pipeThrough: () => ({ getReader: () => ({ read }) }) } }
      : { ok: true, status: 200, json: async () => ({ answers: [{ touched: 1 }] }) },
  ) as unknown as typeof fetch;
  const scope = connect();
  let shown = -1;
  const stop = scope.watch(
    async () => {
      server.asked++;
      return { sent: server.now, rests: ['letter'] };
    },
    ({ sent }) => (shown = sent),
  );
  const letter = () => {
    server.now++;
    lines.push('data: letter\n\n');
    heard();
  };

  return { scope, server, letter, stop, shown: () => shown };
};

beforeEach(() => jest.useFakeTimers({ now: new Date('2026-12-28T09:00:05') }));
afterEach(() => jest.useRealTimers());

it('shows at once what one colleague does, and asks every few seconds while a mailing goes out', async () => {
  const { server, letter, stop, shown } = page();
  await jest.advanceTimersByTimeAsync(10);
  letter();
  await jest.advanceTimersByTimeAsync(10);
  expect(shown()).toBe(1);

  // 500 letters in 50 seconds.
  const before = server.asked;
  for (let i = 0; i < 500; i++) {
    letter();
    await jest.advanceTimersByTimeAsync(100);
  }
  expect(server.asked - before).toBeLessThan(25);

  // The last word is never dropped.
  await jest.advanceTimersByTimeAsync(3_000);
  expect(shown()).toBe(501);
  const after = server.asked;
  await jest.advanceTimersByTimeAsync(20_000);
  expect(server.asked).toBe(after);
  stop();
});

it('lets nobody wait for what they do themselves, also while a mailing goes out', async () => {
  const { scope, server, letter, stop, shown } = page();
  await jest.advanceTimersByTimeAsync(10);
  for (let i = 0; i < 50; i++) {
    letter();
    await jest.advanceTimersByTimeAsync(100);
  }
  letter();
  await jest.advanceTimersByTimeAsync(10);
  expect(shown()).toBeLessThan(server.now);

  await scope.act('undo', { call: 'call 1' });
  await jest.advanceTimersByTimeAsync(10);
  expect(shown()).toBe(server.now);
  stop();
});

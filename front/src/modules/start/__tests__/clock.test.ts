import { connect } from 'scope';

/** A server that says of each kind what its answer rests on, and hears what is asked. */
const world = (rests: Record<string, string[]>) => {
  const asked: string[] = [];
  globalThis.TextDecoderStream ??= class {} as typeof TextDecoderStream;
  globalThis.fetch = jest.fn(async (address, how) => {
    if (String(address).includes('/live'))
      return { ok: true, body: { pipeThrough: () => ({ getReader: () => ({ read: () => new Promise(() => {}) }) }) } };
    const { steps } = JSON.parse(how?.body as string) as { steps: { with: { kind: string } }[] };
    const kinds = steps.map((step) => step.with.kind);
    asked.push(kinds.join(' + '));

    return { ok: true, status: 200, json: async () => ({ answers: kinds.map((kind) => ({ rows: [], rests: [kind, ...(rests[kind] ?? [])] })) }) };
  }) as unknown as typeof fetch;
  const scope = connect();
  const stops = Object.keys(rests).map((kind) =>
    scope.watch(() => scope.find(kind as 'task', { fields: ['title'] }), () => undefined),
  );

  return { asked, stop: () => stops.forEach((stop) => stop()) };
};
const looks = (state: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => jest.useFakeTimers({ now: new Date('2026-12-28T08:59:30Z') }));
afterEach(() => {
  looks('visible');
  jest.useRealTimers();
});

it('asks again each minute what goes by the time alone, and nothing else', async () => {
  const { asked, stop } = world({ mailing: ['clock'], draft: [] });
  await jest.advanceTimersByTimeAsync(10);
  await jest.advanceTimersByTimeAsync(58_000);
  expect(asked).toEqual(['mailing + draft']);

  await jest.advanceTimersByTimeAsync(3_000);
  expect(asked).toEqual(['mailing + draft', 'mailing']);
  stop();
});

it('asks for what an answer says the moment of at that moment, and not before', async () => {
  const { asked, stop } = world({ task: ['clock:2026-12-28T12:00:00.000001Z'] });
  await jest.advanceTimersByTimeAsync(3 * 3_600_000);
  expect(asked).toEqual(['task']);

  await jest.advanceTimersByTimeAsync(31_000);
  expect(asked).toEqual(['task', 'task']);
  stop();
});

it('asks nothing while nobody sees the page, and what it has missed when somebody comes back', async () => {
  const { asked, stop } = world({ mailing: ['clock'], draft: [] });
  await jest.advanceTimersByTimeAsync(1_000);
  looks('hidden');
  await jest.advanceTimersByTimeAsync(8 * 3_600_000);
  expect(asked).toEqual(['mailing + draft']);

  looks('visible');
  await jest.advanceTimersByTimeAsync(10);
  expect(asked).toEqual(['mailing + draft', 'mailing']);
  stop();
});

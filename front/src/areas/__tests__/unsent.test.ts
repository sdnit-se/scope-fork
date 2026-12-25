import { createStore } from 'jotai';

const ME = 'm1';

/** The tabs that are open, as the browser knows them by their locks. */
const held = new Set<string>();

beforeAll(() => {
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: {
      request: async (
        name: string,
        _: LockOptions,
        work: () => Promise<unknown>,
      ) => {
        if (held.has(name)) throw new DOMException('', 'TimeoutError');
        held.add(name);

        return work();
      },
      query: async () => ({ held: [...held].map((name) => ({ name })) }),
    },
  });
});

/** Opens Scope in a tab of its own, with a memory of its own. */
const tab = async (whose = ME) => {
  sessionStorage.clear();
  jest.resetModules();
  const { keepUnsent, unsentIn } =
    await jest.requireActual<typeof import('~/areas/unsent')>('~/areas/unsent');
  const store = createStore();
  const before = new Set(held);
  await keepUnsent(store, whose);
  const [lock] = [...held].filter((name) => !before.has(name));

  return { ...unsentIn(store), close: () => held.delete(lock) };
};

it('has what was written and not sent when its tab was closed, and not what stands in one that is open', async () => {
  const first = await tab();
  first.write('mail about c1', 'Hej Kim');
  const second = await tab();
  second.write('mail about c2', 'Hej Åsa');
  expect(second.read('mail about c1')).toBe('');

  first.close();
  expect((await tab('m2')).read('mail about c1')).toBe('');
  const third = await tab();
  expect(third.read('mail about c1')).toBe('Hej Kim');
  expect(third.read('mail about c2')).toBe('');

  // What has been sent since does not come back.
  third.write('mail about c1', '');
  third.close();
  second.close();
  const last = await tab();
  expect(last.read('mail about c1')).toBe('');
  expect(last.read('mail about c2')).toBe('Hej Åsa');
});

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

/** What each tab hears when another one keeps something. */
type Hears = (event: StorageEvent) => void;
const hearing = new Map<string, Hears>();

/** Opens Scope in a tab of its own, with a memory of its own or what one had that is opened again. */
const tab = async (whose = ME, memory: Record<string, string> = {}) => {
  sessionStorage.clear();
  for (const [key, value] of Object.entries(memory))
    sessionStorage.setItem(key, value);
  jest.resetModules();
  const { keepUnsent, unsentIn } =
    await jest.requireActual<typeof import('~/areas/unsent')>('~/areas/unsent');
  const store = createStore();
  const before = new Set(held);
  const kept = { ...localStorage };
  const added = jest.spyOn(window, 'addEventListener').mockReturnValue();
  await keepUnsent(store, whose);
  const [lock] = [...held].filter((name) => !before.has(name));
  // The browser tells all the others.
  for (const key of new Set([...Object.keys(kept), ...Object.keys(localStorage)]))
    if (kept[key] !== localStorage[key])
      for (const hears of hearing.values())
        hears(
          new StorageEvent('storage', {
            key,
            oldValue: kept[key] ?? null,
            newValue: localStorage.getItem(key),
          }),
        );
  // The store listens too, before the tab does.
  const heard = added.mock.calls.filter(([name]) => name === 'storage').at(-1);
  if (heard) hearing.set(lock, heard[1] as Hears);
  added.mockRestore();

  return {
    ...unsentIn(store),
    close: () => {
      hearing.delete(lock);
      held.delete(lock);
    },
  };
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

it('has both of two that go by the same name, each for a tab of its own, and once what was the same in both', async () => {
  localStorage.clear();
  const [first, second] = [await tab(), await tab()];
  first.write('new person', 'Kim');
  second.write('new person', 'Åsa');
  for (const one of [first, second]) one.write('mail about c1', 'Hej Kim');
  first.close();
  second.close();
  const third = await tab();
  expect(third.read('mail about c1')).toBe('Hej Kim');
  third.write('mail about c1', '');
  const fourth = await tab();
  const names = [third, fourth].map((one) => one.read('new person'));
  expect(names.sort()).toEqual(['Kim', 'Åsa']);
  expect(fourth.read('mail about c1')).toBe('');
});

describe('a browser that is started again and opens its tabs one by one', () => {
  /** Two tabs that somebody has written in, of which the first is open again and has taken the second for closed. */
  const start = async () => {
    localStorage.clear();
    const first = await tab();
    first.write('mail about c1', 'Hej Kim');
    const memory = { first: { ...sessionStorage }, second: {} };
    const second = await tab();
    second.write('mail about c2', 'Hej Åsa');
    second.write('mail about c3', 'Hej Bo');
    memory.second = { ...sessionStorage };
    first.close();
    second.close();
    const again = await tab(ME, memory.first);
    expect(again.read('mail about c2')).toBe('Hej Åsa');

    return { first: again, openSecond: () => tab(ME, memory.second) };
  };

  it('has each text in the tab where it was written, and there alone', async () => {
    const { first, openSecond } = await start();
    const second = await openSecond();
    expect(second.read('mail about c2')).toBe('Hej Åsa');
    expect(first.read('mail about c2')).toBe('');
    expect(first.read('mail about c1')).toBe('Hej Kim');
    expect(second.read('mail about c1')).toBe('');
  });

  it('does not bring back what has been sent or written on in the first meanwhile', async () => {
    const { first, openSecond } = await start();
    first.write('mail about c2', '');
    first.write('mail about c3', 'Hej Bo, hur går det?');
    const second = await openSecond();
    expect(second.read('mail about c2')).toBe('');
    expect(second.read('mail about c3')).toBe('');
    expect(first.read('mail about c3')).toBe('Hej Bo, hur går det?');
  });

  it('leaves two that go by the same name each where it was written', async () => {
    localStorage.clear();
    const first = await tab();
    first.write('new person', 'Kim');
    const memory = { ...sessionStorage };
    const second = await tab();
    second.write('new person', 'Åsa');
    const other = { ...sessionStorage };
    first.close();
    second.close();
    expect((await tab(ME, memory)).read('new person')).toBe('Kim');
    expect((await tab(ME, other)).read('new person')).toBe('Åsa');
  });

  it('gives it back also when the first has been loaded again since', async () => {
    const { first, openSecond } = await start();
    const memory = { ...sessionStorage };
    first.close();
    const again = await tab(ME, memory);
    expect(again.read('mail about c2')).toBe('Hej Åsa');
    const second = await openSecond();
    expect(second.read('mail about c2')).toBe('Hej Åsa');
    expect(again.read('mail about c2')).toBe('');
  });
});

import { begin, readsSwedish, rememberLanguage } from '@/start/begin';
import { reloadWindow } from '~/utils/reloadWindow';

jest.mock('~/utils/reloadWindow', () => ({ reloadWindow: jest.fn() }));

const reload = jest.mocked(reloadWindow);
const missing = () =>
  Promise.reject(new TypeError('Importing a module script failed.'));
const run = jest.fn();
let answers = true;
/** One start of a page that misses a file, until it has begun again or said so. */
const start = async (program: () => Promise<() => void> = missing) => {
  document.body.innerHTML = '<div id="root"></div>';
  const begun = begin(program);
  await jest.advanceTimersByTimeAsync(10_000);
  await begun;

  return document.body.textContent;
};

beforeEach(() => {
  jest.useFakeTimers();
  reload.mockClear();
  run.mockClear();
  answers = true;
  window.sessionStorage.clear();
  window.localStorage.clear();
  globalThis.fetch = jest.fn(async () => ({ ok: answers })) as never;
});
afterEach(() => jest.useRealTimers());

it('begins again twice by itself when a file has not come, and then says so with a button', async () => {
  expect(await start()).toBe('');
  expect(reload).toHaveBeenCalledTimes(1);
  expect(await start()).toBe('');
  expect(reload).toHaveBeenCalledTimes(2);

  expect(await start()).toBe('Scope cannot be reached. Try again.Reload');
  expect(reload).toHaveBeenCalledTimes(2);

  document.querySelector('button')?.click();
  await jest.advanceTimersByTimeAsync(0);
  expect(reload).toHaveBeenCalledTimes(3);
});

it('waits before it begins again', async () => {
  void begin(missing);
  await jest.advanceTimersByTimeAsync(900);
  expect(reload).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(200);
  expect(reload).toHaveBeenCalledTimes(1);
});

it('says so while nobody answers, and begins again when the line is back', async () => {
  answers = false;
  expect(await start()).toContain('Scope cannot be reached.');
  document.querySelector('button')?.click();
  await jest.advanceTimersByTimeAsync(0);
  expect(reload).not.toHaveBeenCalled();

  answers = true;
  window.dispatchEvent(new Event('online'));
  await jest.advanceTimersByTimeAsync(0);
  expect(reload).toHaveBeenCalled();
});

it.each([
  ['here', () => rememberLanguage('sv-SE')],
  [
    'in the program before',
    () => window.localStorage.setItem('locale', 'sv-SE'),
  ],
])('says it in the language that somebody read %s', async (_, read) => {
  read();
  answers = false;
  expect(await start()).toBe('Scope går inte att nå. Försök igen.Ladda om');
});

it('does not begin again in a browser that keeps no count', async () => {
  const kept = jest
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new Error('full');
    });
  expect(await start()).toContain('Scope cannot be reached.');
  expect(reload).not.toHaveBeenCalled();
  kept.mockRestore();
});

it('counts anew once the program has come, and leaves its own faults alone', async () => {
  await start();
  await start(async () => run);
  expect(run).toHaveBeenCalledTimes(1);
  await start();
  await start();
  expect(reload).toHaveBeenCalledTimes(3);

  await expect(
    begin(() => Promise.reject(new Error('a fault of its own'))),
  ).rejects.toThrow('a fault of its own');
  expect(reload).toHaveBeenCalledTimes(3);
});

it('runs nothing of the program while one of its files is missing, so that nothing typed is lost', async () => {
  await start(async () => {
    await Promise.all([Promise.resolve(run), missing()]);

    return run;
  });
  expect(run).not.toHaveBeenCalled();
  expect(reload).toHaveBeenCalledTimes(1);
});

it('has the Swedish words come for whoever read Swedish here, whatever their browser says', () => {
  expect(readsSwedish()).toBe(false);
  rememberLanguage('sv-SE');
  expect(readsSwedish()).toBe(true);
});

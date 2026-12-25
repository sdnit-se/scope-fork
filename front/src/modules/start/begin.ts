import { checkIfItsAViteStaleChunkLazyLoadingError } from '@/error-handler/utils/checkIfItsAViteStaleChunkLazyLoadingError';
import { isAnswered } from '@/error-handler/utils/isAnswered';
import { reloadWindow } from '~/utils/reloadWindow';

/** How long it waits before each time that it begins again by itself. */
const PAUSES = [1_000, 4_000];
const TRIED = 'scope-start-tried';
const LANGUAGE = 'scope-language';

/** They stand here in both languages, since the file with the Swedish ones may be the one that has not come. */
const WORDS = {
  en: { sentence: 'Scope cannot be reached. Try again.', button: 'Reload' },
  sv: { sentence: 'Scope går inte att nå. Försök igen.', button: 'Ladda om' },
};

/** Keeps which language somebody reads, for a start that comes no further than to its own first file. */
export const rememberLanguage = (language: string) => {
  try {
    window.localStorage.setItem(LANGUAGE, language);
  } catch {
    // Then it is the one of the browser.
  }
};

/** What they read here the last time, or in the program before this one, or else what their browser says. */
export const readsSwedish = () => {
  let kept: string | null = null;
  try {
    kept = localStorage.getItem(LANGUAGE) ?? localStorage.getItem('locale');
  } catch {
    // A browser that lets nobody keep anything.
  }

  return (kept ?? navigator.language).startsWith('sv');
};

/** Counts one more start, and says how long to wait before it. A browser that keeps no count would begin again in a circle. */
const nextPause = () => {
  try {
    const tried = Number(window.sessionStorage.getItem(TRIED));
    if (tried < PAUSES.length)
      window.sessionStorage.setItem(TRIED, `${tried + 1}`);

    return PAUSES[tried];
  } catch {
    return undefined;
  }
};

const forgetTries = () => {
  try {
    window.sessionStorage.removeItem(TRIED);
  } catch {
    // There are none.
  }
};

/** Says that nobody answers, with a button. It begins again when that is pressed, and when the line comes back. */
const tell = () => {
  const { sentence, button } = readsSwedish() ? WORDS.sv : WORDS.en;
  const box = document.createElement('div');
  box.setAttribute('role', 'alert');
  box.style.cssText =
    'position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 16px; text-align: center; font: 15px system-ui, sans-serif; color-scheme: light dark; color: CanvasText';
  const again = document.createElement('button');
  again.textContent = button;
  again.style.cssText =
    'font: inherit; color: inherit; background: none; border: 1px solid; border-radius: 4px; padding: 8px 16px; cursor: pointer';
  box.append(sentence, again);
  const begin = async () => {
    again.disabled = true;
    forgetTries();
    if (await isAnswered()) reloadWindow();
    again.disabled = false;
  };
  again.addEventListener('click', begin);
  window.addEventListener('online', begin);
  document.getElementById('root')?.replaceChildren(box);
};

/**
 * Loads the program, and runs it when all of it is there. One of its many files that does not come, as in a train or while the server starts,
 * would otherwise leave an empty page. Nobody has written anything there yet, and the browser keeps what has come, so it begins again: twice by
 * itself, and then when somebody says so.
 */
export const begin = async (load: () => Promise<() => void>) => {
  let run: () => void;
  try {
    run = await load();
  } catch (error) {
    if (!checkIfItsAViteStaleChunkLazyLoadingError(error as Error)) throw error;
    for (let pause = nextPause(); pause !== undefined; pause = nextPause()) {
      await new Promise((go) => setTimeout(go, pause));
      if (await isAnswered()) return reloadWindow();
    }

    return tell();
  }
  forgetTries();
  run();
};

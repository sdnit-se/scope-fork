import { type useStore } from 'jotai';
import { v4 } from 'uuid';

import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

type Texts = Record<string, string>;

const inTab = createAtomState<Texts>({
  key: 'unsent',
  defaultValue: {},
  useSessionStorage: true,
});
const inPage = createAtomState<Texts>({
  key: 'unsent.sealed',
  defaultValue: {},
});

/**
 * What is written about something and neither sent nor saved, like `useState('')`. It is still there after a look at another page, and when the
 * page is loaded again or closed. What is `sealed` is never written down in the browser, so it lasts only as long as the page does, and the
 * browser asks whoever leaves while there is any.
 */
export const useUnsent = (about: string, sealed = false) => {
  const [texts, setTexts] = useAtomState(sealed ? inPage : inTab);

  return [
    texts[about] ?? '',
    (text: string) =>
      setTexts(({ [about]: _, ...others }) =>
        text ? { ...others, [about]: text } : others,
      ),
  ] as const;
};

/** The same for several things at once, such as whom a mail goes to and what it says: what somebody has filled in, how more is, and how it is let go of. */
export const useDraft = <T extends Record<string, string>>(about: string) => {
  const [texts, setTexts] = useAtomState(inTab);
  const draftIn = (all: Texts): Partial<T> => JSON.parse(all[about] ?? '{}');

  return [
    draftIn(texts),
    (more: Partial<T>) =>
      setTexts((all) => ({
        ...all,
        [about]: JSON.stringify({ ...draftIn(all), ...more }),
      })),
    () => setTexts(({ [about]: _, ...others }) => others),
  ] as const;
};

/** All of a draft as one text, but for what it was sent as. So whoever sends it can tell later whether somebody has written in it since. */
export const asWritten = <T extends Record<string, string>>(
  draft: Partial<T>,
  ...but: (keyof T)[]
) =>
  JSON.stringify(
    Object.entries(draft)
      .filter(([name, text]) => text && !but.includes(name))
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );

/** What `useUnsent` keeps, for what is no part of a screen, such as the moment when a page is left. */
export const unsentIn = (store: ReturnType<typeof useStore>) => ({
  read: (about: string) => store.get(inTab.atom)[about] ?? '',
  write: (about: string, text: string) => {
    const { [about]: was = '', ...others } = store.get(inTab.atom);
    if (text !== was)
      store.set(inTab.atom, text ? { ...others, [about]: text } : others);
  },
});

/** Whether anything that is sealed would go with the page, and how it is let go of, when whoever wrote it is not signed in any more. */
export const sealedIn = (store: ReturnType<typeof useStore>) => ({
  is: () => Object.keys(store.get(inPage.atom)).length > 0,
  forget: () => store.set(inPage.atom, {}),
});

let keptFor = '';

const placeOf = (whose: string, tab: string) => `scope-unsent:${whose}:${tab}`;
const TAB = 'scope-tab';
/** Stands in the place of a tab when another one has taken over its texts. One that differs from what that had by the same name is left there. */
const TAKEN = 'taken';
const read = (kept: string | null): Texts => JSON.parse(kept ?? '{}');
const only = (texts: Texts, which: (about: string, text: string) => boolean) =>
  Object.fromEntries(
    Object.entries(texts).filter(([about, text]) => which(about, text)),
  );

/** How long the page before this one in the same tab may take to be gone. */
const GONE_AFTER = 1_000;

/** The name of this tab, which it has for as long as it is open. A tab that was made of another one, with all that it knew, gets its own. */
const nameTab = async () => {
  const mine = (tab: string) =>
    new Promise<boolean>((know) => {
      navigator.locks
        .request(
          `${TAB}:${tab}`,
          { signal: AbortSignal.timeout(GONE_AFTER) },
          () => {
            know(true);

            return new Promise(() => {});
          },
        )
        .catch(() => know(false));
    });
  let tab = sessionStorage.getItem(TAB) ?? v4();
  if (!(await mine(tab))) await mine((tab = v4()));
  sessionStorage.setItem(TAB, tab);

  return tab;
};

/**
 * Has what is written and not sent outlast its tab. Each tab keeps its own in the browser, under the name of whoever writes, and takes over what
 * the tabs that are closed by now have left. So two open tabs never write in each other's texts.
 */
export const keepUnsent = async (
  store: ReturnType<typeof useStore>,
  whose: string,
) => {
  if (keptFor === whose) return;
  keptFor = whose;
  window.addEventListener('beforeunload', (event) => {
    if (sealedIn(store).is()) event.preventDefault();
  });
  // A browser that keeps nothing, or cannot say which tabs are open, has what is written for as long as the tab.
  try {
    const tab = await nameTab();
    const mine = placeOf(whose, tab);
    const { held = [] } = await navigator.locks.query();
    const isOpen = (place: string) =>
      held.some(({ name }) => name === `${TAB}:${place.split(':')[2]}`);
    const others = Object.keys(localStorage).filter(
      (place) => place.startsWith(placeOf(whose, '')) && place !== mine,
    );
    // A browser that is started again opens its tabs one after the other, so the first took this one for closed. What that one no longer has as
    // it was, has been sent from there or written on.
    const had = store.get(inTab.atom);
    const place = read(localStorage.getItem(mine));
    const texts =
      TAKEN in place
        ? only(
            had,
            (about, text) =>
              about in place ||
              others.some(
                (other) => read(localStorage.getItem(other))[about] === text,
              ),
          )
        : { ...had };
    const left = others
      .filter((other) => !isOpen(other))
      .map((other) => {
        const { [TAKEN]: _, ...theirs } = read(localStorage.getItem(other));
        const rest = only(
          theirs,
          (about, text) => about in texts && texts[about] !== text,
        );
        Object.assign(texts, only(theirs, (about) => !(about in texts)));

        return [other, JSON.stringify({ [TAKEN]: TAKEN, ...rest })];
      });
    const keep = () => {
      const texts = store.get(inTab.atom);
      if (Object.keys(texts).length === 0) localStorage.removeItem(mine);
      else localStorage.setItem(mine, JSON.stringify(texts));
    };
    store.sub(inTab.atom, () => {
      try {
        keep();
      } catch {
        // There is no more room. The tab still has it.
      }
    });
    store.set(inTab.atom, texts);
    keep();
    left.forEach(([other, rest]) => localStorage.setItem(other, rest));
    // One that comes back has its texts itself, and they are no longer here too.
    window.addEventListener('storage', ({ key, oldValue, newValue }) => {
      if (!key?.startsWith(placeOf(whose, ''))) return;
      const [was, back] = [oldValue, newValue].map(read);
      if (TAKEN in was && !(TAKEN in back))
        store.set(
          inTab.atom,
          only(store.get(inTab.atom), (about, text) => back[about] !== text),
        );
    });
  } catch {
    return;
  }
};

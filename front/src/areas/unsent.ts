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
 * page is loaded again or closed. What is `sealed` is never written down in the browser, so it lasts only as long as the page does.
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

let keptFor = '';

const placeOf = (whose: string, tab: string) => `scope-unsent:${whose}:${tab}`;
const TAB = 'scope-tab';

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
  // A browser that keeps nothing, or cannot say which tabs are open, has what is written for as long as the tab.
  try {
    const tab = await nameTab();
    const { held = [] } = await navigator.locks.query();
    const isOpen = (place: string) =>
      held.some(({ name }) => name === `${TAB}:${place.split(':')[2]}`);
    const left = Object.keys(localStorage).filter(
      (place) => place.startsWith(placeOf(whose, '')) && !isOpen(place),
    );
    const own = store.get(inTab.atom);
    const taken: Texts = Object.assign(
      {},
      ...left.map((place) => JSON.parse(localStorage.getItem(place) ?? '{}')),
      own,
    );
    const keep = () => {
      const texts = store.get(inTab.atom);
      const place = placeOf(whose, tab);
      if (Object.keys(texts).length === 0) localStorage.removeItem(place);
      else localStorage.setItem(place, JSON.stringify(texts));
    };
    store.sub(inTab.atom, () => {
      try {
        keep();
      } catch {
        // There is no more room. The tab still has it.
      }
    });
    store.set(inTab.atom, taken);
    keep();
    left.forEach((place) => localStorage.removeItem(place));
    // A browser that is started again opens its tabs one after the other, each with what it had. What this one took from a tab that comes later
    // is that one's again, or it could be sent from both.
    window.addEventListener('storage', ({ key, newValue }) => {
      if (key === null || newValue === null || !left.includes(key)) return;
      const back: Texts = JSON.parse(newValue);
      store.set(
        inTab.atom,
        Object.fromEntries(
          Object.entries(store.get(inTab.atom)).filter(
            ([about, text]) =>
              about in own || text !== taken[about] || text !== back[about],
          ),
        ),
      );
    });
  } catch {
    return;
  }
};

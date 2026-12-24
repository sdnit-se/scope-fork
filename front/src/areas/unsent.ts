import { type useStore } from 'jotai';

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
 * page is loaded again. What is `sealed` is never written down in the browser, so it lasts only as long as the page does.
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

/** What `useUnsent` keeps, for what is no part of a screen, such as the moment when a page is left. */
export const unsentIn = (store: ReturnType<typeof useStore>) => ({
  read: (about: string) => store.get(inTab.atom)[about] ?? '',
  write: (about: string, text: string) => {
    const { [about]: was = '', ...others } = store.get(inTab.atom);
    if (text !== was)
      store.set(inTab.atom, text ? { ...others, [about]: text } : others);
  },
});

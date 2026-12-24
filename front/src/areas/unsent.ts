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

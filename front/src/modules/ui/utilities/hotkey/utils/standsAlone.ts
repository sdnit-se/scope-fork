import { isWrittenIn } from '@/ui/utilities/hotkey/utils/isWrittenIn';

/** How soon after one letter whoever writes a word presses the next. */
const PAUSE = 300;

/** How long somebody may think between the keys of one shortcut. */
const PATIENCE = 2_000;

/** The keys that were pressed last where nobody writes, the latest first. */
let pressed: { key: string; at: number }[] = [];

window.addEventListener(
  'keydown',
  ({ key, target }) => {
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(key)) return;
    if (isWrittenIn(target)) pressed = [];
    else pressed = [{ key: key.toLowerCase(), at: Date.now() }, ...pressed].slice(0, 9);
  },
  true,
);

/**
 * Does something for the letters that were just pressed, one after the other, unless they stand in a word. Whoever goes on writing when nothing
 * takes their words, such as after Enter in a title, means none of them as a shortcut.
 */
export const standsAlone = (keys: string[], then: () => void) => {
  const mine = pressed.slice(0, keys.length);
  const first = mine.at(-1);
  const before = pressed[keys.length];
  if (
    first === undefined ||
    mine.map(({ key }) => key).join() !== keys.toReversed().join() ||
    mine[0].at - first.at > PATIENCE ||
    (before !== undefined && first.at - before.at < PAUSE)
  )
    return;
  const [last] = pressed;
  setTimeout(() => {
    if (pressed[0] === last) then();
  }, PAUSE);
};

/**
 * The accents of a Swedish keyboard, each with what a letter gets of it. They are keys that wait for their letter, of which a browser says only
 * where they lie: alone, with Shift, and with AltGr or a Mac's Option.
 */
const ACCENTS: Record<string, string[]> = {
  Equal: ['´', '`'],
  BracketRight: ['¨', '^', '~'],
};
const ON_LETTER: Record<string, string> = {
  '´': '́',
  '`': '̀',
  '¨': '̈',
  '^': '̂',
  '~': '̃',
};

const accentOf = (event: KeyboardEvent) => {
  if (event.key !== 'Dead') return '';
  const isThird = event.altKey || event.getModifierState('AltGraph');

  return ACCENTS[event.code]?.[isThird ? 2 : event.shiftKey ? 1 : 0] ?? '';
};

/** Shift and the like, which are held while another key is pressed. */
const isHeld = ({ key }: KeyboardEvent) =>
  ['Shift', 'Control', 'Alt', 'AltGraph', 'Meta'].includes(key);

/** The accent that waits, and the key that it waits for. */
let accent = '';
let waited: { accent: string; by?: Event } = { accent: '' };
window.addEventListener(
  'keydown',
  (event) => {
    if (isHeld(event)) return;
    waited = { accent, by: event };
    accent = accentOf(event);
  },
  true,
);

/**
 * What a key writes, for whoever hears it before there is a box to write in, or nothing if it does something else. In a box the browser itself
 * puts an accent on its letter, and nowhere else.
 */
export const letterOf = (event: KeyboardEvent) => {
  const { key, altKey, ctrlKey, metaKey } = event;
  if (key.length !== 1) return undefined;
  // With AltGr one writes such as @, though Windows calls it Ctrl and Alt, and with a Mac's Option too.
  const isThird = event.getModifierState('AltGraph');
  if (!isThird && (ctrlKey || metaKey || (altKey && /[a-z\d ]/i.test(key))))
    return undefined;
  const mark = waited.by === event ? waited.accent : '';
  // Some have put it on already.
  if (mark === '' || !/[a-z ]/i.test(key)) return key;
  if (key === ' ') return mark;
  const whole = (key + ON_LETTER[mark]).normalize('NFC');

  return whole.length === 1 ? whole : mark + key;
};

/**
 * Has an accent that was pressed before there was a box go on the letter that is pressed in it, with `put`. The browser would write the letter
 * without it.
 */
export const bringAccent = (put: (letter: string) => void) => {
  if (accent === '') return;
  const hear = (event: KeyboardEvent) => {
    if (isHeld(event)) return;
    window.removeEventListener('keydown', hear, true);
    const letter = letterOf(event);
    if (letter === undefined || letter === event.key) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    put(letter);
  };
  window.addEventListener('keydown', hear, true);
};

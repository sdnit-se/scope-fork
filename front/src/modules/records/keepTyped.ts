import {
  type Box,
  doIn,
  doInEditor,
  isEdit,
  type Key,
  markAll,
  putIn,
} from '@/records/inBox';
import { bringAccent, letterOf } from '@/records/letterOf';

/** As long as something new takes to open on a slow line, where each of several answers takes seconds. */
const WAITS = 20_000;

/** Ctrl and A, by which somebody marks what stands in the field that they have pressed, to write something else. */
const MARK = 'Mark';

/** What goes to another line or does something with it. */
const GOES = new Set(['ArrowUp', 'ArrowDown']);

/**
 * What somebody has typed and nobody has got yet, the first first. There is one line of it for the whole page. With one for each box that is
 * about to open, the letters for the third would come before those for the second when the answers are slow.
 */
let typed: (string | Key)[] = [];
/** What is on its way to open and will be written in. Those that `goesOn` come after another box, so any key is for them. */
const coming = new Map<
  object,
  { goesOn: boolean; isText: boolean; wait?: number }
>();
let isGiving = false;
/** Whether a key is being pressed again here. */
let isOurs = false;
/** How often somebody has let go of what they had typed. */
let drops = 0;
/** Tells somebody that what they typed is saved nowhere. */
let tell: ((letters: string) => void) | undefined;

const plain = (key: string): Key => ({
  key,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
});

const isWritten = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input, textarea'));

const boxHere = (): Box | undefined => {
  const { activeElement: at } = document;

  return at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement
    ? at
    : undefined;
};

const isEditorHere = () =>
  document.activeElement instanceof HTMLElement &&
  document.activeElement.isContentEditable;

/** Whether a letter is heard where the keyboard is: in a box, or on the cell of a list, which it opens. */
const isHeard = () =>
  isWritten(document.activeElement) ||
  document.querySelector('[data-cell][data-spot]') !== null;

const later = (ms = 0) => new Promise((next) => setTimeout(next, ms));

/** Writes in the editor that has the keyboard, which hears it as keys. */
const writeIn = (keys: (string | Key)[]) => {
  let text = '';
  const write = () => {
    if (text !== '') document.execCommand('insertText', false, text);
    text = '';
  };
  for (const one of keys) {
    if (typeof one === 'string') text += one;
    else if (one.key === 'Enter') text += '\n';
    else {
      write();
      if (one.key === MARK) document.execCommand('selectAll');
      else doInEditor(one);
    }
  }
  write();
};

/** Presses a key where the keyboard is. Gives back whether nobody has done anything with it. */
const press = ({ key, shiftKey, ctrlKey, altKey, metaKey }: Key) => {
  const how = {
    key,
    code: key,
    shiftKey,
    ctrlKey,
    altKey,
    metaKey,
    bubbles: true,
    cancelable: true,
  };
  const at = document.activeElement ?? document.body;
  isOurs = true;
  const isLeft = at.dispatchEvent(new window.KeyboardEvent('keydown', how));
  isOurs = false;
  at.dispatchEvent(new window.KeyboardEvent('keyup', how));

  return isLeft;
};

/** Gives the next letters, or the next key, to whoever has the keyboard. */
const giveNext = async () => {
  if (isEditorHere()) return writeIn(typed.splice(0));
  const box = boxHere();
  const [next] = typed;
  if (typeof next === 'string') {
    if (box === undefined) press(plain(next));
    const key = typed.findIndex((one) => typeof one !== 'string');
    const many = box === undefined ? 1 : key < 0 ? typed.length : key;
    const letters = typed.splice(0, many).join('');
    if (box !== undefined) putIn(box, letters);

    return;
  }
  typed.shift();
  if (next.key === MARK) return box && markAll(box);
  // What the browser does in a box it does only for a key that somebody presses.
  const isLeft = press(next);
  if (isLeft && box && (isEdit(next) || GOES.has(next.key))) {
    doIn(box, next);
    if (isEdit(next)) return;
  }
  if (isLeft && next.key === 'Enter' && box instanceof HTMLTextAreaElement)
    return putIn(box, '\n');
  if (box === undefined || typed.length === 0) return;
  // The box may close only after a moment, and the next one may open only when it is reached.
  await later();
  if (boxHere() === box) await later(50);
  for (
    let tries = 0;
    tries < 20 &&
    typed.length > 0 &&
    coming.size === 0 &&
    !isHeard();
    tries++
  )
    await later(25);
};

const give = async () => {
  if (isGiving) return;
  isGiving = true;
  // An editor puts the place to write where it belongs just after it has taken the keyboard, and a box marks what stands in it.
  await Promise.resolve();
  while (typed.length > 0 && coming.size === 0) {
    await giveNext();
    // What this has opened is there for the next one.
    if (typed.length > 0) await later();
  }
  isGiving = false;
  rest();
};

const hear = (event: KeyboardEvent) => {
  if (isOurs) return;
  const { key, target } = event;
  if (isWritten(target) && typed.length === 0 && !isGiving) return drop();
  if (key === 'Escape') return letGo();
  const letter = letterOf(event);
  const isCommand = event.ctrlKey || event.metaKey;
  const isMark = isCommand && !event.altKey && key.toLowerCase() === 'a';
  const isEdited = isEdit(event);
  if (!isMark && !letter && !isEdited && (isCommand || event.altKey)) return;
  const last = typed.at(-1);
  // Enter may also be the press that opens it, which is still held, or a second one because nothing has come yet.
  const isMeant =
    !event.repeat &&
    (last !== undefined ||
      isGiving ||
      [...coming.values()].some(({ goesOn }) => goesOn));
  // In a list to choose from it would go to a line that has not come yet, and Enter would take another one.
  const isForText = [...coming.values()].some(({ isText }) => isText);
  const { shiftKey, ctrlKey, altKey, metaKey } = event;
  const pressed: Key = { key, shiftKey, ctrlKey, altKey, metaKey };
  if (isMark) typed.push(plain(MARK));
  else if (letter) typed.push(...letter);
  else if (
    key === 'Backspace' &&
    !isCommand &&
    !altKey &&
    typeof last === 'string'
  )
    typed.pop();
  // All that moves in a text or takes something away is kept too. Without it the rest would be written in another place, or over all of it.
  else if (
    isEdited ||
    key === 'Tab' ||
    (key === 'Enter' && isMeant) ||
    (GOES.has(key) && (isMeant || isForText))
  )
    typed.push(pressed);
  else return;
  event.preventDefault();
  event.stopImmediatePropagation();
};

const hearPaste = (event: ClipboardEvent) => {
  if (isWritten(event.target) && typed.length === 0 && !isGiving) return drop();
  typed.push(...(event.clipboardData?.getData('text') ?? '').split(''));
  event.preventDefault();
  event.stopImmediatePropagation();
};

/** What takes the keyboard first is what was to open. */
const arrive = ({ target }: FocusEvent) => {
  if (!isWritten(target)) return;
  bringAccent((letter) => {
    const box = boxHere();
    if (box) putIn(box, letter);
    else writeIn([...letter]);
  });
  forget();
  void give();
};

/** The second press of a double click is still the one on "New". A button that takes what is typed, such as "Create", waits for it. */
const hearPress = ({ detail, target }: MouseEvent) => {
  const isForIt =
    target instanceof Element &&
    target.closest('[data-globally-prevent-click-outside="true"]') !== null;
  if (detail < 2 && !isForIt) drop();
};

const forget = () => {
  coming.forEach(({ wait }) => window.clearTimeout(wait));
  coming.clear();
};

const listen = () => {
  // Those that are there already are not added a second time.
  window.addEventListener('keydown', hear, true);
  window.addEventListener('paste', hearPaste, true);
  window.addEventListener('focusin', arrive, true);
  window.addEventListener('mousedown', hearPress, true);
};

const rest = () => {
  if (coming.size > 0 || typed.length > 0 || isGiving) return;
  window.removeEventListener('keydown', hear, true);
  window.removeEventListener('paste', hearPaste, true);
  window.removeEventListener('focusin', arrive, true);
  window.removeEventListener('mousedown', hearPress, true);
};

/** Throws away what nobody has got yet, as somebody means it to be. */
export const letGo = () => {
  if (typed.length > 0) drops++;
  typed = [];
  forget();
  rest();
};

/** The same when nobody has said so. What they typed is still theirs then, to copy. */
const drop = () => {
  const letters = lettersLeft();
  letGo();
  if (letters !== '') tell?.(letters);
};

/** Hears what somebody has typed for a box that had not come when they went elsewhere, or that never came. */
export const whenDropped = (hear: (letters: string) => void) => {
  tell = hear;

  return () => {
    tell = undefined;
  };
};

/**
 * Keeps what somebody types between a press on "New" and the moment when its name can be written, and does it there: letters, and the Tab or
 * Enter after them. Otherwise the first letters are lost, or taken for shortcuts. A press or Escape ends it: what opens after that is something
 * else. Whoever begins it ends it too, when nothing opens or what opens may be no box, since nothing else hears a key until then. `begun` is
 * what was typed to open it. Whoever ends it with `true` has what nobody has got yet pressed again, where the keyboard is by then. What `goesOn`
 * comes after a box that is left, and is waited for as long as that takes. `isText` says that it is a box for a text, and no list to choose from.
 */
export const keepTyped = (begun = '', goesOn = false, isText = false) => {
  const one = {};
  const end = (isGoneOn = false) => {
    if (!coming.has(one)) return;
    // What was typed for it is for nobody then, unless something else is on its way.
    if (!isGoneOn && coming.size === 1) return drop();
    window.clearTimeout(coming.get(one)?.wait);
    coming.delete(one);
    setTimeout(() => void give());
  };
  typed.unshift(...begun);
  coming.set(one, {
    goesOn,
    isText,
    wait: goesOn ? undefined : window.setTimeout(end, WAITS),
  });
  listen();

  return end;
};

/** Whether what is typed waits for something that is about to open. */
export const isAwaited = () => coming.size > 0;

/** Whether somebody has typed on already, for what comes after the box that they have just left. */
export const isTypedOn = () => typeof typed[0] === 'string';

/** As long as whoever saves waits for a box that is on its way. */
const PATIENCE = 10_000;

/**
 * Waits until all that somebody has typed stands where it belongs, for whoever is about to save it. Gives back whether it does: they may have let
 * go of it meanwhile, or what it is for has not come.
 */
export const allGiven = async () => {
  const before = drops;
  for (
    let waited = 0;
    waited < PATIENCE && (typed.length > 0 || isGiving);
    waited += 25
  )
    await later(25);

  return typed.length === 0 && !isGiving && drops === before;
};

/** The letters that nobody has got yet. */
export const lettersLeft = () =>
  typed.filter((one) => typeof one === 'string').join('');

/** For what has opened and has no box to write in, or has not come. */
export const opensNoBox = () => drop();

/** The same for a field that has just opened. Its box may have the keyboard already, or be fetched first. */
export const keepUntilOpen = (begun = '', isText = false) => {
  if (!boxHere() && !isEditorHere()) return keepTyped(begun, false, isText);
  typed.unshift(...begun);
  void give();

  return undefined;
};

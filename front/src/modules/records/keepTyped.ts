import { bringAccent, letterOf } from '@/records/letterOf';

/** A key that is no letter, as it was pressed. */
type Key = Pick<KeyboardEvent, 'key' | 'shiftKey'>;
type Box = HTMLInputElement | HTMLTextAreaElement;

/** As long as something new takes to open on a slow line, where each of several answers takes seconds. */
const WAITS = 20_000;

/** Ctrl and A, by which somebody marks what stands in the field that they have pressed, to write something else. */
const MARK = 'Mark';

/** What moves the keyboard or changes something, beside Tab. */
const DOES = new Set([
  'Enter',
  'Delete',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

/**
 * What somebody has typed and nobody has got yet, the first first. There is one line of it for the whole page. With one for each box that is
 * about to open, the letters for the third would come before those for the second when the answers are slow.
 */
let typed: (string | Key)[] = [];
/** What is on its way to open and will be written in. Those that `goesOn` come after another box, so any key is for them. */
const coming = new Map<object, { goesOn: boolean; wait?: number }>();
let isGiving = false;
/** Whether a key is being pressed again here. */
let isOurs = false;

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

/** In place of what is marked, as the browser would, or at the end. As React hears of it: by the setter of the element itself, and an event. */
const putIn = (target: Box, text: string) => {
  const { value, selectionStart, selectionEnd } = target;
  const isMarked =
    value !== '' && selectionStart === 0 && selectionEnd === value.length;
  Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(target),
    'value',
  )?.set?.call(target, (isMarked ? '' : value) + text);
  target.dispatchEvent(new Event('input', { bubbles: true }));
  // An amount is put in threes as it comes, and is longer then than what was typed.
  const end = target.value.length;
  if (target instanceof HTMLTextAreaElement || target.type === 'text')
    target.setSelectionRange(end, end);
};

/** Writes in the editor that has the keyboard, which hears it as keys. */
const writeIn = (keys: (string | Key)[]) => {
  const text = keys
    .map((one) =>
      typeof one === 'string' ? one : one.key === 'Enter' ? '\n' : '',
    )
    .join('');
  if (text !== '') document.execCommand('insertText', false, text);
};

/** Presses a key where the keyboard is. Gives back whether nobody has done anything with it. */
const press = ({ key, shiftKey }: Key) => {
  const how = { key, code: key, shiftKey, bubbles: true, cancelable: true };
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
    if (box === undefined) press({ key: next, shiftKey: false });
    const key = typed.findIndex((one) => typeof one !== 'string');
    const many = box === undefined ? 1 : key < 0 ? typed.length : key;
    const letters = typed.splice(0, many).join('');
    if (box !== undefined) putIn(box, letters);

    return;
  }
  typed.shift();
  if (next.key === MARK) return box?.select();
  // The browser begins a new line only for a key that somebody presses.
  if (press(next) && next.key === 'Enter' && box instanceof HTMLTextAreaElement)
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
  const { key, shiftKey, target } = event;
  if (isWritten(target) && typed.length === 0 && !isGiving) return drop();
  if (key === 'Escape') return drop();
  const letter = letterOf(event);
  const isCommand = event.ctrlKey || event.metaKey;
  const isMark = isCommand && !event.altKey && key.toLowerCase() === 'a';
  if (!isMark && !letter && (isCommand || event.altKey)) return;
  const last = typed.at(-1);
  // Enter may also be the press that opens it, which is still held, or a second one because nothing has come yet.
  const isMeant =
    !event.repeat &&
    (last !== undefined ||
      isGiving ||
      [...coming.values()].some(({ goesOn }) => goesOn));
  if (isMark) typed.push({ key: MARK, shiftKey });
  else if (letter) typed.push(...letter);
  else if (key === 'Tab') typed.push({ key, shiftKey });
  else if (key === 'Backspace') {
    if (typeof last === 'string') typed.pop();
    else if (last !== undefined) typed.push({ key, shiftKey });
  } else if (DOES.has(key) && isMeant) typed.push({ key, shiftKey });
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

/** The second press of a double click is still the one on "New". */
const hearPress = ({ detail }: MouseEvent) => {
  if (detail < 2) drop();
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

const drop = () => {
  typed = [];
  forget();
  rest();
};

/**
 * Keeps what somebody types between a press on "New" and the moment when its name can be written, and does it there: letters, and the Tab or
 * Enter after them. Otherwise the first letters are lost, or taken for shortcuts. A press or Escape ends it: what opens after that is something
 * else. Whoever begins it ends it too, when nothing opens or what opens may be no box, since nothing else hears a key until then. `begun` is
 * what was typed to open it. Whoever ends it with `true` has what nobody has got yet pressed again, where the keyboard is by then. What `goesOn`
 * comes after a box that is left, and is waited for as long as that takes.
 */
export const keepTyped = (begun = '', goesOn = false) => {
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
    wait: goesOn ? undefined : window.setTimeout(end, WAITS),
  });
  listen();

  return end;
};

/** For what has opened and has no box to write in. */
export const opensNoBox = () => drop();

/** The same for a field that has just opened. Its box may have the keyboard already, or be fetched first. */
export const keepUntilOpen = (begun = '') => {
  if (!boxHere() && !isEditorHere()) return keepTyped(begun);
  typed.unshift(...begun);
  void give();

  return undefined;
};

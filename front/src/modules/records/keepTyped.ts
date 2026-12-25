import { bringAccent, letterOf } from '@/records/letterOf';

const isWritten = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input, textarea'));

/** As long as something new takes to open on a slow line, where each of several answers takes seconds. */
const WAITS = 20_000;

/** Ctrl and A, by which somebody marks what stands in the field that they have pressed, to write something else. */
const MARK = 'Mark';

/** In place of what is marked, as the browser would, or at the end. As React hears of it: by the setter of the element itself, and an event. */
const putIn = (target: Box, typed: string) => {
  const { value, selectionStart, selectionEnd } = target;
  const isMarked = value !== '' && selectionStart === 0 && selectionEnd === value.length;
  const text = (isMarked ? '' : value) + typed;
  Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(target),
    'value',
  )?.set?.call(target, text);
  target.dispatchEvent(new Event('input', { bubbles: true }));
  // An amount is put in threes as it comes, and is longer then than what was typed.
  const end = target.value.length;
  if (target instanceof HTMLTextAreaElement || target.type === 'text')
    target.setSelectionRange(end, end);
};

/** Presses a key where the keyboard is. Gives back whether nobody has taken it. */
const press = (name: string, before?: (event: Event) => void) => {
  const how = { key: name, code: name, bubbles: true, cancelable: true };
  const at = document.activeElement ?? document.body;
  const event = new window.KeyboardEvent('keydown', how);
  before?.(event);
  const isLeft = at.dispatchEvent(event);
  at.dispatchEvent(new window.KeyboardEvent('keyup', how));

  return isLeft;
};

type Box = HTMLInputElement | HTMLTextAreaElement;

const boxHere = () => {
  const { activeElement: at } = document;

  return at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement
    ? at
    : undefined;
};

const isEditorHere = () =>
  document.activeElement instanceof HTMLElement &&
  document.activeElement.isContentEditable;

/** Writes in the editor that has the keyboard, which hears it as keys. */
const writeIn = (keys: string[]) => {
  const text = keys
    .map((one) => (one === 'Enter' ? '\n' : one))
    .filter((one) => one.length === 1)
    .join('');
  if (text !== '') document.execCommand('insertText', false, text);
};

const putAccent = () =>
  bringAccent((letter) => {
    const box = boxHere();
    if (box) putIn(box, letter);
    else writeIn([...letter]);
  });

/** Types what nobody has got where the keyboard is by now, such as on a cell that opens at the first letter. */
const typeAgain = async (keys: string[]) => {
  for (const [at, key] of keys.entries()) {
    if (isEditorHere()) return writeIn(keys.slice(at));
    const box = boxHere();
    // What the last one has opened may keep keys until it is there, and has them in their order then.
    const isLeft = press(key);
    if (isLeft && box && key.length === 1) putIn(box, key);
    // What the key has opened is there for the next one.
    await Promise.resolve();
  }
};

/** The box that has the keyboard once what the last key did has been drawn, since a field may open only when it is reached. */
const nextBox = async (): Promise<Box | undefined> => {
  for (let tries = 0; tries < 20; tries++) {
    await new Promise((next) => setTimeout(next, tries && 25));
    const box = boxHere();
    if (box || isEditorHere()) return box;
  }

  return undefined;
};

/**
 * Keeps what somebody types between a press on "New" and the moment when its name can be written, and does it there: letters, and the Tab or
 * Enter after them. Otherwise the first letters are lost, or taken for shortcuts. A press or Escape ends it: what opens after that is something
 * else. Whoever begins it ends it too, when nothing opens or what opens may be no box, since nothing else hears a key until then. `begun` is
 * what was typed to open it. Whoever ends it with `true` has what nobody has got yet pressed again, where the keyboard is by then.
 */
export const keepTyped = (begun = '') => {
  /** Letters, and the names of keys between them. */
  const typed: string[] = [...begun];
  let isGiven = false;
  /** The key that is pressed again here. */
  let ours: Event | undefined;
  const end = (isGoneOn = false) => {
    window.removeEventListener('keydown', hear, true);
    window.removeEventListener('paste', hearPaste, true);
    window.removeEventListener('focusin', give, true);
    window.removeEventListener('mousedown', hearPress, true);
    clearTimeout(wait);
    const left = typed.splice(0);
    if (isGoneOn) void typeAgain(left);
  };
  const drop = () => {
    typed.length = 0;
    end();
  };
  /** The second press of a double click is still the one on "New". */
  const hearPress = ({ detail }: MouseEvent) => {
    if (detail < 2) drop();
  };
  const hear = (event: KeyboardEvent) => {
    if (event === ours) return;
    if (isWritten(event.target) && !isGiven) return end();
    const isMark =
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      event.key.toLowerCase() === 'a';
    const letter = letterOf(event);
    const isOther = event.ctrlKey || event.metaKey || event.altKey;
    if (!isMark && !letter && isOther) return;
    const key = isMark ? MARK : event.key;
    if (key === 'Escape') return drop();
    if (key === 'Backspace') typed.pop();
    // Enter alone may be the press that opens it, which is still held.
    else if (letter) typed.push(...letter);
    else if (isMark || key === 'Tab' || (key === 'Enter' && typed.length > 0))
      typed.push(key);
    else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const hearPaste = (event: ClipboardEvent) => {
    if (isWritten(event.target) && !isGiven) return end();
    // One letter after the other, since what is longer is the name of a key.
    typed.push(...(event.clipboardData?.getData('text') ?? '').split(''));
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const give = async ({ target }: Pick<FocusEvent, 'target'>) => {
    if (isGiven || !isWritten(target)) return;
    putAccent();
    if (target instanceof HTMLElement && target.isContentEditable) {
      const left = [...typed];
      end();
      // An editor puts the place to write where it belongs just after it has taken the keyboard, and hears this as keys.
      await Promise.resolve();
      writeIn(left);

      return;
    }
    if (typed.length === 0 || !boxHere()) return end();
    // What is typed from here on comes after the rest.
    isGiven = true;
    await Promise.resolve();
    for (
      let box = boxHere();
      box && typed.length > 0;
      box = typed.length > 0 ? await nextBox() : undefined
    ) {
      const key = typed.findIndex((one) => one.length > 1);
      const letters = typed.splice(0, key < 0 ? typed.length : key).join('');
      if (letters !== '') putIn(box, letters);
      else if (typed[0] === MARK) {
        typed.shift();
        box.select();
      } else press(typed.splice(0, 1)[0], (event) => (ours = event));
    }
    // No box came after the last key, but the text of a note may, or a cell.
    end(true);
  };
  const wait = setTimeout(() => end(), WAITS);
  window.addEventListener('keydown', hear, true);
  window.addEventListener('paste', hearPaste, true);
  window.addEventListener('focusin', give, true);
  window.addEventListener('mousedown', hearPress, true);

  // The box may have the keyboard already, as one does that is fetched only the first time.
  if (begun !== '') void give({ target: document.activeElement });

  // Once a box has got something, this goes on by itself to the end of what was typed.
  return (isGoneOn = false) => {
    if (!isGiven) end(isGoneOn);
  };
};

const isWritten = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input, textarea'));

/** The keys that go on from what was typed, to the next field or to the end. */
const KEYS = ['Tab', 'Enter'];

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

type Box = HTMLInputElement | HTMLTextAreaElement;

const boxHere = () => {
  const { activeElement: at } = document;

  return at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement
    ? at
    : undefined;
};

/** The box that has the keyboard once what the last key did has been drawn, since a field may open only when it is reached. */
const nextBox = async (): Promise<Box | undefined> => {
  for (let tries = 0; tries < 20; tries++) {
    await new Promise((next) => setTimeout(next, tries && 25));
    const box = boxHere();
    if (box) return box;
  }

  return undefined;
};

/**
 * Keeps what somebody types between a press on "New" and the moment when its name can be written, and does it there: letters, and the Tab or
 * Enter after them. Otherwise the first letters are lost, or taken for shortcuts. The answer ends it, for when nothing opens, and so does a
 * press or Escape: what opens after that is something else. `begun` is what was typed to open it.
 */
export const keepTyped = (begun = '') => {
  /** Letters, and the names of keys between them. */
  const typed: string[] = [...begun];
  let isGiven = false;
  /** The key that is pressed again here. */
  let ours: Event | undefined;
  const end = () => {
    window.removeEventListener('keydown', hear, true);
    window.removeEventListener('paste', hearPaste, true);
    window.removeEventListener('focusin', give, true);
    window.removeEventListener('pointerdown', drop, true);
    clearTimeout(wait);
  };
  const drop = () => {
    typed.length = 0;
    end();
  };
  const hear = (event: KeyboardEvent) => {
    if (event === ours) return;
    if (isWritten(event.target) && !isGiven) return end();
    const isMark =
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      event.key.toLowerCase() === 'a';
    if (!isMark && (event.ctrlKey || event.metaKey || event.altKey)) return;
    const key = isMark ? MARK : event.key;
    if (key === 'Escape') return drop();
    if (key === 'Backspace') typed.pop();
    else if (key.length === 1 || isMark || (KEYS.includes(key) && typed.length > 0))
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
  const press = (name: string) => {
    const how = { key: name, code: name, bubbles: true, cancelable: true };
    const at = document.activeElement ?? document.body;
    ours = new window.KeyboardEvent('keydown', how);
    at.dispatchEvent(ours);
    at.dispatchEvent(new window.KeyboardEvent('keyup', how));
  };
  const give = async ({ target }: FocusEvent) => {
    if (isGiven || !isWritten(target)) return;
    if (target instanceof HTMLElement && target.isContentEditable) {
      end();
      // An editor puts the place to write where it belongs just after it has taken the keyboard, and hears this as keys.
      await Promise.resolve();
      const text = typed.map((one) => (one === 'Enter' ? '\n' : one));
      if (text.length > 0)
        document.execCommand(
          'insertText',
          false,
          text.filter((one) => one.length === 1).join(''),
        );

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
      } else press(typed.splice(0, 1)[0]);
    }
    end();
  };
  const wait = setTimeout(end, WAITS);
  window.addEventListener('keydown', hear, true);
  window.addEventListener('paste', hearPaste, true);
  window.addEventListener('focusin', give, true);
  window.addEventListener('pointerdown', drop, true);

  return end;
};

/** A key that is no letter, as it was pressed. */
export type Key = Pick<
  KeyboardEvent,
  'key' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'
>;
export type Box = HTMLInputElement | HTMLTextAreaElement;

const BACK = ['Home', 'ArrowLeft', 'Backspace'];
const ON = ['End', 'ArrowRight', 'Delete'];
const TAKES = ['Backspace', 'Delete'];

/** How far a key goes in a text, or nothing for one that neither moves in it nor takes anything away. */
const reachOf = ({ key, ctrlKey, altKey, metaKey }: Key) => {
  const isMac = /Mac|iP/.test(navigator.platform);
  if (![...BACK, ...ON].includes(key)) return undefined;
  // Elsewhere Alt and an arrow leave the page.
  if (isMac ? ctrlKey : altKey || metaKey) return undefined;
  if (key === 'Home' || key === 'End' || metaKey) return 'line';

  return (isMac ? altKey : ctrlKey) ? 'word' : 'letter';
};

export const isEdit = (key: Key) => reachOf(key) !== undefined;

/** Those whose cursor is known. Where the browser puts it in one that has just opened is its own affair, and may be before what stands there. */
const placed = new WeakSet<Box>();

const spanOf = (box: Box): [from: number, to: number] => {
  const { value, selectionStart: from, selectionEnd: to } = box;
  const isPlaced = placed.has(box) || from !== to;
  placed.add(box);

  return from === null || to === null || !isPlaced
    ? [value.length, value.length]
    : [from, to];
};

const point = (box: Box, from: number, to = from, isBack = false) => {
  // One for an address does not say where its cursor is, and lets nobody put it.
  if (box.selectionStart !== null)
    box.setSelectionRange(from, to, isBack ? 'backward' : 'forward');
};

/** As React hears of it: by the setter of the element itself, and an event. */
const write = (box: Box, text: string, at: number) => {
  Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(box),
    'value',
  )?.set?.call(box, text);
  point(box, at);
  box.dispatchEvent(new Event('input', { bubbles: true }));
  // An amount is put in threes as it comes, and is longer then than what was typed.
  if (at === text.length) point(box, box.value.length);
};

/** Writes where the cursor is and in place of what is marked, as the browser would. */
export const putIn = (box: Box, text: string) => {
  const { value } = box;
  const [from, to] = spanOf(box);
  write(
    box,
    value.slice(0, from) + text + value.slice(to),
    from + text.length,
  );
};

/**
 * Does in a box what the browser does there with a key that somebody presses: it goes to another place, marks something on the way with Shift, or
 * takes something away.
 */
export const doIn = (box: Box, key: Key) => {
  const reach = reachOf(key);
  const { value, selectionDirection } = box;
  const [from, to] = spanOf(box);
  const isBack = BACK.includes(key.key);
  const next = (at: number) => {
    const rest = isBack ? value.slice(0, at) : value.slice(at);
    const parts =
      reach === 'line'
        ? rest.split('\n')
        : reach === 'word'
          ? rest.match(isBack ? /\S*\s*$/ : /^\s*\S*/)
          : [...rest];
    const { length } = parts?.at(isBack ? -1 : 0) ?? '';

    return isBack ? at - length : at + length;
  };
  if (TAKES.includes(key.key)) {
    const [start, end] =
      from !== to
        ? [from, to]
        : isBack
          ? [next(from), from]
          : [from, next(from)];
    if (start !== end)
      write(box, value.slice(0, start) + value.slice(end), start);
  } else if (key.shiftKey) {
    const [stays, goes] =
      selectionDirection === 'backward' ? [to, from] : [from, to];
    const at = next(goes);
    point(box, Math.min(stays, at), Math.max(stays, at), at < stays);
  } else {
    const at = isBack ? from : to;
    point(box, from !== to && reach === 'letter' ? at : next(at));
  }
};

/** The same in an editor, which hears of it from the browser. */
export const doInEditor = (key: Key) => {
  const reach = reachOf(key);
  const selection = document.getSelection();
  if (!reach || !selection) return;
  const isBack = BACK.includes(key.key);
  const goes = (how: 'move' | 'extend') =>
    selection.modify(
      how,
      isBack ? 'backward' : 'forward',
      { letter: 'character', word: 'word', line: 'lineboundary' }[reach],
    );
  if (!TAKES.includes(key.key)) return goes(key.shiftKey ? 'extend' : 'move');
  if (selection.isCollapsed) goes('extend');
  document.execCommand('delete');
};

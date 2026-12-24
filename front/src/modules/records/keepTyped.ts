const isWritten = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input, textarea'));

/** As long as something new takes to open on a slow line. */
const WAITS = 5_000;

/**
 * Keeps what somebody types between a press on "New" and the moment when its name can be written, and puts it there. Otherwise
 * the first letters are lost, or taken for shortcuts. The answer ends it, for when nothing opens.
 */
export const keepTyped = () => {
  let typed = '';
  const end = () => {
    window.removeEventListener('keydown', hear, true);
    window.removeEventListener('focusin', give, true);
    clearTimeout(wait);
  };
  const hear = (event: KeyboardEvent) => {
    if (isWritten(event.target)) return end();
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Backspace') typed = typed.slice(0, -1);
    else if (event.key.length === 1) typed += event.key;
    else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const give = ({ target }: FocusEvent) => {
    if (!isWritten(target)) return;
    end();
    if (
      typed === '' ||
      !(
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement
      )
    )
      return;
    // What takes the keyboard may mark all that stands in it, so this comes after that. As React hears of it: by the setter of the element
    // itself, and an event.
    queueMicrotask(() => {
      const text = target.value + typed;
      Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(target),
        'value',
      )?.set?.call(target, text);
      target.dispatchEvent(new Event('input', { bubbles: true }));
      if (target instanceof HTMLTextAreaElement || target.type === 'text')
        target.setSelectionRange(text.length, text.length);
    });
  };
  const wait = setTimeout(end, WAITS);
  window.addEventListener('keydown', hear, true);
  window.addEventListener('focusin', give, true);

  return end;
};

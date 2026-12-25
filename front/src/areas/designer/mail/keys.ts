import type { Editor } from './editor.svelte.ts';

/** Does what a key means where a mail is composed. While a dialog is open the keys are the dialog's: Escape closes it. */
export function onKey(event: KeyboardEvent, editor: Pick<Editor, 'duplicate' | 'redo' | 'remove' | 'selection' | 'selectOut' | 'undo'>) {
  if (event.defaultPrevented || document.querySelector('dialog[open]') !== null) return;

  const at = document.activeElement;
  const typing = at instanceof HTMLElement && (at.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(at.tagName));
  const command = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();

  if (command && key === 'z') {
    event.preventDefault();

    if (event.shiftKey) editor.redo();
    else editor.undo();
  } else if (command && key === 'y') {
    event.preventDefault();
    editor.redo();
  } else if (command && key === 'd' && !typing) {
    event.preventDefault();
    editor.duplicate();
  } else if ((event.key === 'Delete' || event.key === 'Backspace') && !typing && editor.selection.layer !== 'page') {
    event.preventDefault();

    // Once a part is gone its section is marked, which the next one would take.
    if (!event.repeat) editor.remove();
  } else if (event.key === 'Escape' && at instanceof HTMLElement && at.isContentEditable) {
    event.preventDefault();
    at.blur();
  } else if (event.key === 'Escape' && editor.selection.layer !== 'page' && !typing) {
    event.preventDefault();
    editor.selectOut();
  }
}

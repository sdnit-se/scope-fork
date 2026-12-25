import assert from 'node:assert/strict';

import { onKey } from '../keys.ts';

/** What the keys do to a mail with a part of it marked, and whether the browser may still do its own with them. */
const presses = (...keys: KeyboardEventInit[]) => {
  const did: string[] = [];
  const does = (what: string) => () => void did.push(what);
  const editor = { selection: { layer: 'part' }, undo: does('undo'), redo: does('redo'), duplicate: does('duplicate'), remove: does('remove'), selectOut: does('out') };
  const left = keys.map((key) => {
    const event = new KeyboardEvent('keydown', { ...key, cancelable: true });

    onKey(event, editor as never);

    return !event.defaultPrevented;
  });

  return { did, left };
};

const KEYS = [{ key: 'Escape' }, { key: 'z', ctrlKey: true }, { key: 'd', ctrlKey: true }, { key: 'Delete' }];

test('keys that are pressed in a dialog are for the dialog, and change nothing in the mail behind it', () => {
  assert.deepEqual(presses(...KEYS), { did: ['out', 'undo', 'duplicate', 'remove'], left: [false, false, false, false] });

  const dialog = document.body.appendChild(document.createElement('dialog'));

  dialog.setAttribute('open', '');
  assert.deepEqual(presses(...KEYS), { did: [], left: [true, true, true, true] });
  dialog.remove();
  assert.equal(presses(...KEYS).did.length, 4);
});

test('Delete that is held down takes away what is marked, and not its section after it', () => {
  const held = { key: 'Backspace', repeat: true };

  assert.deepEqual(presses({ key: 'Backspace' }, held, held), { did: ['remove'], left: [false, false, false] });
});

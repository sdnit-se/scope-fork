import { type Id } from 'scope';

import { keepTyped } from '@/records/keepTyped';

/** How long its editor may take to come, which is loaded with the first of them. */
const TRIES = 60;
const PAUSE = 50;

/** Has whoever has just named a note or a task write on in its text, where that is in sight and empty. Otherwise nobody hears what they type. */
export const writeOnIn = async (id: Id) => {
  const find = () =>
    document.querySelector<HTMLElement>(
      `[data-text-of="${id}"] [contenteditable="true"]`,
    );
  let text = find();
  if (!text) {
    const end = keepTyped();
    for (let n = 0; n < TRIES && !text; n++) {
      await new Promise((next) => setTimeout(next, PAUSE));
      text = find();
    }
    // They have gone elsewhere, or there is something in it already.
    if (text?.textContent !== '' || document.activeElement !== document.body)
      return end();
  }
  if (text.textContent === '') text.focus();
};

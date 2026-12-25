import { type Id } from 'scope';

/** Has whoever has just named a note or a task write on in its text, where that is in sight and empty. Otherwise nobody hears what they type. */
export const writeOnIn = (id: Id) => {
  const text = document.querySelector<HTMLElement>(
    `[data-text-of="${id}"] [contenteditable="true"]`,
  );
  if (text?.textContent === '') text.focus();
};

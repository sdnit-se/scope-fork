import { type Id } from 'scope';

import { keepTyped } from '@/records/keepTyped';
import { letterOf } from '@/records/letterOf';

/** How long the text may take to come, with its editor. */
const TRIES = 60;
const PAUSE = 50;

/** How to bring the text of a note or a task into sight, where it stands in a tab that is not open. */
const tabs = new Map<Id, () => void>();

export const offerText = (id: Id, open: () => void) => {
  tabs.set(id, open);

  return () => void tabs.delete(id);
};

const textOf = (id: Id) =>
  document.querySelector<HTMLElement>(
    `[data-text-of="${id}"] [contenteditable="true"]`,
  );

const begin = async (id: Id, letter: string) => {
  const end = keepTyped(letter);
  tabs.get(id)?.();
  for (let n = 0; n < TRIES && !textOf(id); n++)
    await new Promise((next) => setTimeout(next, PAUSE));
  if (document.activeElement === document.body) textOf(id)?.focus();
  end();
};

/**
 * Has whoever has just named a new note or a task write on in its text. Where that is not in sight it comes with the first letter, and not
 * before, since they may want something else. Otherwise nobody hears what they type.
 */
export const writeOnIn = (id: Id) => {
  const text = textOf(id);
  if (text) return text.focus();
  const stop = () => {
    window.removeEventListener('keydown', hear, true);
    window.removeEventListener('pointerdown', stop, true);
    window.removeEventListener('focusin', stop, true);
  };
  const hear = (event: KeyboardEvent) => {
    // A company has no such text, and the key is for something else, as / is for the search.
    const isThere = textOf(id) !== null || tabs.has(id);
    if (!isThere || !document.querySelector(`[data-page-of="${id}"]`))
      return stop();
    const letter = letterOf(event);
    if (!letter) return;
    stop();
    event.preventDefault();
    event.stopImmediatePropagation();
    void begin(id, letter);
  };
  window.addEventListener('keydown', hear, true);
  window.addEventListener('pointerdown', stop, true);
  window.addEventListener('focusin', stop, true);
};

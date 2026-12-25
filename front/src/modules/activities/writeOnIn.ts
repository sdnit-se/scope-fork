import { type Id } from 'scope';

import { isAwaited, isTypedOn, keepTyped } from '@/records/keepTyped';
import { letterOf } from '@/records/letterOf';

const PAUSE = 25;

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

const isOnPage = (id: Id) =>
  document.querySelector(`[data-page-of="${id}"]`) !== null;

/** However long the editor takes, what is typed waits for it, until somebody presses something else or leaves the page. */
const begin = async (id: Id, letter = '') => {
  const end = keepTyped(letter, true, true);
  tabs.get(id)?.();
  while (isAwaited() && !textOf(id) && isOnPage(id))
    await new Promise((next) => setTimeout(next, PAUSE));
  if (isAwaited()) textOf(id)?.focus();
  end();
};

/**
 * Has whoever has just named a new note or a task write on in its text. Where that is not in sight it comes with the first letter, and not
 * before, since they may want something else. Otherwise nobody hears what they type.
 */
export const writeOnIn = (id: Id) => {
  const text = textOf(id);
  if (text) return text.focus();
  if (isTypedOn()) return void begin(id);
  const stop = () => {
    window.removeEventListener('keydown', hear, true);
    window.removeEventListener('pointerdown', stop, true);
    window.removeEventListener('focusin', stop, true);
  };
  const hear = (event: KeyboardEvent) => {
    if (!isOnPage(id)) return stop();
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

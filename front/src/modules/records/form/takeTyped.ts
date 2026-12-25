import { type MouseEvent } from 'react';
import { flushSync } from 'react-dom';

import { leaveInputs } from '@/ui/input/hooks/useLeaveInput';

/** Whether an input holds what cannot be kept, such as half an address or a name that no company goes by. It stays open then, and says so. */
export const wrongInput = () =>
  document.querySelector<HTMLInputElement>(
    'input[aria-invalid="true"], input[data-finds-nothing]',
  );

/** Picks what somebody still looks for, as Tab does, and waits for what is found. Gives back whether nothing is left to pick. */
const pickTyped = async () => {
  const box = [
    ...document.querySelectorAll<HTMLInputElement>('input[data-dropdown-search]'),
  ].find(({ value }) => value.trim() !== '');
  if (!box) return true;
  const { activeElement: at } = document;
  // The arrows may have led to a line of it.
  const from =
    at && box.closest('[data-dropdown-content]')?.contains(at) ? at : box;
  const how = { key: 'Tab', code: 'Tab', bubbles: true, cancelable: true };
  const isLeft = from.dispatchEvent(new window.KeyboardEvent('keydown', how));
  // Else it counts as held, and the next letter that somebody types as Tab.
  document.dispatchEvent(new window.KeyboardEvent('keyup', how));
  // A list that does nothing with Tab is none of a field, but one of currencies.
  if (isLeft) return true;
  let isStopped = false;
  const hear = ({ key }: KeyboardEvent) => (isStopped ||= key === 'Escape');
  window.addEventListener('keydown', hear, true);
  for (
    let n = 0;
    n < 100 && box.isConnected && !box.matches('[data-finds-nothing]');
    n++
  )
    await new Promise((next) => setTimeout(next, 50));
  window.removeEventListener('keydown', hear, true);

  return !box.isConnected && !isStopped;
};

/**
 * Has what somebody has typed and not left yet count for what comes next, such as the record that they create. Gives back whether all of it could
 * be kept. What could not stays open, with the keyboard in it.
 */
export const takeTyped = async () => {
  if (await pickTyped()) {
    // Whoever has been told that it is wrong would let go of it by leaving once more. The input that is left says what it holds first.
    if (!wrongInput()) flushSync(leaveInputs);
    await new Promise((then) => setTimeout(then));
    if (!wrongInput()) return true;
  }
  wrongInput()?.focus();

  return false;
};

/** For a button that does so. Else the press would close a list, and what somebody looked for in it would be gone before the button hears of it. */
export const TAKES_TYPED = {
  'data-globally-prevent-click-outside': 'true',
  onMouseDown: (event: MouseEvent) => event.preventDefault(),
};

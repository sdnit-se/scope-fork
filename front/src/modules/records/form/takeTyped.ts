import { type MouseEvent } from 'react';
import { flushSync } from 'react-dom';

import { allGiven } from '@/records/keepTyped';
import { leaveInputs } from '@/ui/input/hooks/useLeaveInput';

/** Whether an input holds what cannot be kept, such as half an address or a name that no company goes by. It stays open then, and says so. */
export const wrongInput = () =>
  document.querySelector<HTMLInputElement>(
    'input[aria-invalid="true"], input[data-finds-nothing]',
  );

const SEARCH = 'input[data-dropdown-search]';

/** Whether a list with something to look for in it stands open. */
export const isListOpen = () => document.querySelector(SEARCH) !== null;

const BUTTON = 'data-globally-prevent-click-outside';

let pressed: Event | undefined;
/** Whether it is the Tab that is pressed here, and not one of somebody who goes on. */
export const isPressedHere = (event: Event) => event === pressed;

/** Presses Tab there, and gives back whether nobody has done anything with it. */
const pressTab = (at: Element) => {
  const how = { key: 'Tab', code: 'Tab', bubbles: true, cancelable: true };
  pressed = new window.KeyboardEvent('keydown', how);
  const isLeft = at.dispatchEvent(pressed);
  // Else it counts as held, and the next letter that somebody types as Tab.
  document.dispatchEvent(new window.KeyboardEvent('keyup', how));

  return isLeft;
};

/** Leaves every list that is open with what is marked in it, as Tab does, and waits for what is still looked for. Gives back whether all could be left. */
const leaveLists = async () => {
  let isTakenBack = false;
  const hear = (event: Event) => {
    const { target } = event;
    const isButton =
      target instanceof Element && target.closest(`[${BUTTON}="true"]`);
    isTakenBack ||=
      event instanceof KeyboardEvent ? event.key === 'Escape' : !isButton;
  };
  window.addEventListener('keydown', hear, true);
  window.addEventListener('pointerdown', hear, true);
  try {
    for (const box of document.querySelectorAll<HTMLInputElement>(SEARCH)) {
      if (!box.isConnected) continue;
      const { activeElement: at } = document;
      // The arrows may have led to a line of it.
      const list = box.closest('[data-dropdown-content]');
      if (pressTab(at && list?.contains(at) ? at : box)) {
        // It is none of a field, but one of currencies on top of it.
        if (box.value.trim() !== '') return false;
        continue;
      }
      for (
        let n = 0;
        n < 100 &&
        box.isConnected &&
        !isTakenBack &&
        !box.matches('[data-finds-nothing]');
        n++
      )
        await new Promise((next) => setTimeout(next, 50));
      if (box.isConnected || isTakenBack) return false;
    }

    return true;
  } finally {
    window.removeEventListener('keydown', hear, true);
    window.removeEventListener('pointerdown', hear, true);
  }
};

/**
 * Has what somebody has typed and not left yet count for what comes next, such as the record that they create. Gives back whether all of it could
 * be kept. What could not stays open, with the keyboard in it.
 */
export const takeTyped = async () => {
  // Some of it may still wait for a box that is on its way, and would be left out.
  if ((await allGiven()) && (await leaveLists())) {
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
  [BUTTON]: 'true',
  onMouseDown: (event: MouseEvent) => event.preventDefault(),
};

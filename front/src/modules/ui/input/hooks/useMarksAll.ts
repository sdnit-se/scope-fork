import { type FocusEvent, type MouseEvent, useRef } from 'react';

/**
 * For a box with a number in it, as Excel does it: the press that brings the keyboard there marks all of it, so that what is typed takes its
 * place, and the next press puts the cursor where it is. A box that opens with the keyboard in it has just been pressed.
 */
export const useMarksAll = (isOn = true) => {
  const isNew = useRef(true);
  const isComing = useRef(false);
  if (!isOn) return {};

  return {
    // Only the first time: whoever comes back from another window goes on where they were.
    onFocus: ({ currentTarget }: FocusEvent<HTMLInputElement>) => {
      if (isNew.current) currentTarget.select();
      isNew.current = false;
    },
    onMouseDown: ({
      currentTarget,
      button,
      ctrlKey,
    }: MouseEvent<HTMLInputElement>) => {
      // This opens the browser's menu, with what is marked to copy or to paste over.
      if (button !== 0 || ctrlKey) return;
      isComing.current = document.activeElement !== currentTarget;
      const { selectionStart, value } = currentTarget;
      // A phone lets what is marked stay so when somebody presses on it.
      if (!isComing.current && selectionStart !== null)
        currentTarget.setSelectionRange(value.length, value.length);
    },
    // The browser puts the cursor there after the focus, so this comes last. Of a double press the first may have opened the box, and the browser
    // marks a word by it: that is what somebody wants in a text, and only the last three digits of a number.
    onClick: ({ currentTarget, detail }: MouseEvent<HTMLInputElement>) => {
      const { selectionStart, selectionEnd, value } = currentTarget;
      if (
        (detail === 2 && !/\p{L}/u.test(value)) ||
        (isComing.current && selectionStart === selectionEnd)
      )
        currentTarget.select();
      isComing.current = false;
    },
  };
};

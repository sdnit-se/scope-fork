import { type FocusEvent, type MouseEvent, useRef } from 'react';

/**
 * For a box in settings, whose press marks all that stands there, and the next one puts the cursor where it is. With `once` it is marked when the
 * box opens, as in a filter, and each press is the browser's own. A value of a record marks nothing: a key that gets lost there would have the
 * next one take the place of all of it.
 */
export const useMarksAll = (isOn: boolean | 'once' = true) => {
  const isNew = useRef(true);
  const isComing = useRef(false);
  if (!isOn) return {};

  // Only the first time: whoever comes back from another window goes on where they were.
  const onFocus = ({ currentTarget }: FocusEvent<HTMLInputElement>) => {
    if (isNew.current) currentTarget.select();
    isNew.current = false;
  };
  if (isOn === 'once') return { onFocus };

  return {
    onFocus,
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
    // The browser puts the cursor there after the focus, so this comes last. Of a double press the first may have opened the box.
    onClick: ({ currentTarget, detail }: MouseEvent<HTMLInputElement>) => {
      const { selectionStart, selectionEnd } = currentTarget;
      if (detail === 2 || (isComing.current && selectionStart === selectionEnd))
        currentTarget.select();
      isComing.current = false;
    },
  };
};

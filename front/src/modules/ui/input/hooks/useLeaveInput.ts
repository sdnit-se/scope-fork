import { useEffect, useRef } from 'react';

type Leave = () => void;

const open = new Set<Leave>();

/**
 * Leaves every input that is open the way a click beside it does, so that what is typed in it is saved. It is for whatever takes the
 * page away under somebody who writes, since no key and no click tells the input of that. The browser tells none either that it has lost the
 * keyboard when it goes with its page, so whatever is saved then, be it a box of our own or a plain one, loses it here first.
 */
export const leaveInputs = () => {
  [...open].forEach((leave) => leave());
  const { activeElement: at } = document;
  if (at instanceof HTMLElement) at.blur();
};

window.addEventListener('pagehide', leaveInputs);

/** Has an input left by `leaveInputs` for as long as it is open. */
export const useLeaveInput = (leave: Leave | undefined) => {
  const latest = useRef(leave);
  useEffect(() => {
    latest.current = leave;
  });

  useEffect(() => {
    const go = () => latest.current?.();
    open.add(go);

    return () => void open.delete(go);
  }, []);
};

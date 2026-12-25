import { useEffect, useRef } from 'react';

type Leave = (event: MouseEvent) => void;

const open = new Set<Leave>();

/** The page goes, whatever was pressed. */
export const PAGE_GOES = 'pagegoes';

/**
 * Leaves every input that is open the way a click beside it does, so that what is typed in it is saved. It is for whatever takes the
 * page away under somebody who writes, since no key and no click tells the input of that. The browser tells none either that it has lost the
 * keyboard when it goes with its page, so whatever is saved then, be it a box of our own or a plain one, loses it here first.
 *
 * It gives back whether all of them could be left. One that holds something that cannot be read stays the first time, and says so.
 */
export const leaveInputs = () => {
  const areLeft = [...open].map((leave) => {
    const event = new MouseEvent(PAGE_GOES, { cancelable: true });
    leave(event);

    return !event.defaultPrevented;
  });
  if (areLeft.includes(false)) return false;
  const { activeElement: at } = document;
  if (at instanceof HTMLElement) at.blur();

  return true;
};

window.addEventListener('pagehide', leaveInputs);

/** Has an input left by `leaveInputs` for as long as it is open. */
export const useLeaveInput = (leave: Leave | undefined) => {
  const latest = useRef(leave);
  useEffect(() => {
    latest.current = leave;
  });

  useEffect(() => {
    const go = (event: MouseEvent) => latest.current?.(event);
    open.add(go);

    return () => void open.delete(go);
  }, []);
};

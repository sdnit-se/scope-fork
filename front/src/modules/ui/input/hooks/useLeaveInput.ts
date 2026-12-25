import { useEffect, useRef } from 'react';

type Leave = () => void;

const open = new Set<Leave>();

/**
 * Leaves every input that is open the way a click beside it does, so that what is typed in it is saved. It is for whatever takes the
 * page away under somebody who writes, since no key and no click tells the input of that.
 */
export const leaveInputs = () => [...open].forEach((leave) => leave());

window.addEventListener('pagehide', leaveInputs);
// It is heard here before the router hears of it, and so while the input is still there.
window.addEventListener('popstate', leaveInputs, true);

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

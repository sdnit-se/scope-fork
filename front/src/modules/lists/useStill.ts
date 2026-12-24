import { useCallback, useLayoutEffect, useRef } from 'react';

/** A function that is the same each time, so that rows are not drawn again for it, and does what the latest one would. */
export const useStill = <All extends unknown[], Answer>(does: (...all: All) => Answer) => {
  const latest = useRef(does);
  useLayoutEffect(() => {
    latest.current = does;
  });
  return useCallback((...all: All) => latest.current(...all), []);
};

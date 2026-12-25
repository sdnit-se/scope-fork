import { useRef } from 'react';

import { PAGE_GOES } from '@/ui/input/hooks/useLeaveInput';

/** How long somebody needs to see that they were told something. The second click of two is not one of its own. */
const SEEN_AFTER = 1_000;

/**
 * Whether somebody has been told that what they typed cannot be read. Whoever presses beside it all the same after that lets go of it, as with
 * Escape. A phone has no Escape, and whoever is in a hurry would else press on a page where nothing does anything any more.
 */
export const useTold = () => {
  const at = useRef<number | undefined>(undefined);

  return {
    isTold: () => at.current !== undefined && Date.now() - at.current > SEEN_AFTER,
    tell: () => void (at.current ??= Date.now()),
    forget: () => void (at.current = undefined),
    /** What was pressed waits, or it would close the box or send the form without this. Only the page goes when they let go of it. */
    hold: (event: MouseEvent | TouchEvent, isLetGo: boolean) => {
      if (isLetGo && event.type === PAGE_GOES) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
  };
};

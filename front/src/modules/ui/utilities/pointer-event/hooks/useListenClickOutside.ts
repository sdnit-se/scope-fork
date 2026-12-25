import { useCallback, useEffect, type RefObject } from 'react';

import { clickOutsideListenerIsActivatedComponentState } from '@/ui/utilities/pointer-event/states/clickOutsideListenerIsActivatedComponentState';
import { clickOutsideListenerIsMouseDownInsideComponentState } from '@/ui/utilities/pointer-event/states/clickOutsideListenerIsMouseDownInsideComponentState';
import { clickOutsideListenerMouseDownHappenedComponentState } from '@/ui/utilities/pointer-event/states/clickOutsideListenerMouseDownHappenedComponentState';
import { useStore } from 'jotai';
import { isDefined } from 'twenty-shared/utils';

const CLICK_OUTSIDE_DEBUG_MODE = false;

export type ClickOutsideListenerProps<T extends Element> = {
  refs: Array<RefObject<T | null>>;
  excludedClickOutsideIds?: string[];
  callback: (event: MouseEvent | TouchEvent) => void;
  listenerId: string;
  enabled?: boolean;
  /** Whether something is typed inside, which a press on `TAKES_AWAY` would lose before it has become a click. */
  isTypedIn?: boolean;
};

/** A link leads elsewhere as soon as the mouse is down on it, and another box has the keyboard then. */
const TAKES_AWAY =
  'a[href], input:not([type="checkbox"], [type="radio"]), textarea, [contenteditable="true"]';

export const useListenClickOutside = <T extends Element>({
  refs,
  excludedClickOutsideIds,
  callback,
  listenerId,
  enabled = true,
  isTypedIn = false,
}: ClickOutsideListenerProps<T>) => {
  const store = useStore();

  const isExcluded = useCallback(
    (target: EventTarget | null) => {
      let currentElement = target as HTMLElement | null;

      while (currentElement) {
        const { globallyPreventClickOutside, clickOutsideId } =
          currentElement.dataset ?? {};

        if (
          globallyPreventClickOutside === 'true' ||
          (isDefined(clickOutsideId) &&
            isDefined(excludedClickOutsideIds) &&
            excludedClickOutsideIds.includes(clickOutsideId))
        ) {
          return true;
        }

        currentElement = currentElement.parentElement;
      }

      return false;
    },
    [excludedClickOutsideIds],
  );

  const handleMouseDown = useCallback(
    (event: MouseEvent | TouchEvent) => {
      const clickOutsideListenerIsActivated = store.get(
        clickOutsideListenerIsActivatedComponentState.atomFamily({
          instanceId: listenerId,
        }),
      );

      store.set(
        clickOutsideListenerMouseDownHappenedComponentState.atomFamily({
          instanceId: listenerId,
        }),
        true,
      );

      const isListening = clickOutsideListenerIsActivated && enabled;

      if (!isListening) {
        return;
      }

      const clickedOnAtLeastOneRef = refs
        .filter((ref) => !!ref.current)
        .some((ref) => ref.current?.contains(event.target as Node));

      store.set(
        clickOutsideListenerIsMouseDownInsideComponentState.atomFamily({
          instanceId: listenerId,
        }),
        clickedOnAtLeastOneRef,
      );

      if (
        isTypedIn &&
        event.type === 'mousedown' &&
        !clickedOnAtLeastOneRef &&
        event.target instanceof Element &&
        event.target.closest(TAKES_AWAY) &&
        !isExcluded(event.target)
      ) {
        callback(event);
      }
    },
    [listenerId, enabled, refs, store, isTypedIn, isExcluded, callback],
  );

  const handleClickOutside = useCallback(
    (event: MouseEvent | TouchEvent) => {
      const clickOutsideListenerIsActivated = store.get(
        clickOutsideListenerIsActivatedComponentState.atomFamily({
          instanceId: listenerId,
        }),
      );

      const isListening = clickOutsideListenerIsActivated && enabled;

      const isMouseDownInside = store.get(
        clickOutsideListenerIsMouseDownInsideComponentState.atomFamily({
          instanceId: listenerId,
        }),
      );

      const hasMouseDownHappened = store.get(
        clickOutsideListenerMouseDownHappenedComponentState.atomFamily({
          instanceId: listenerId,
        }),
      );

      const isClickedOnExcluded = isExcluded(event.target);

      const clickedOnAtLeastOneRef = refs
        .filter((ref) => !!ref.current)
        .some((ref) => ref.current?.contains(event.target as Node));

      const shouldTrigger =
        isListening &&
        hasMouseDownHappened &&
        !clickedOnAtLeastOneRef &&
        !isMouseDownInside &&
        !isClickedOnExcluded;

      if (CLICK_OUTSIDE_DEBUG_MODE) {
        console.log('click outside compare ref', {
          listenerId,
          shouldTrigger,
          clickedOnAtLeastOneRef,
          isMouseDownInside,
          isListening,
          hasMouseDownHappened,
          isClickedOnExcluded,
          enabled,
          event,
        });
      }

      if (shouldTrigger) {
        callback(event);
      }
    },
    [listenerId, enabled, refs, isExcluded, callback, store],
  );

  useEffect(() => {
    document.addEventListener('mousedown', handleMouseDown, {
      capture: true,
    });
    document.addEventListener('click', handleClickOutside, { capture: true });
    document.addEventListener('touchstart', handleMouseDown, {
      capture: true,
    });
    document.addEventListener('touchend', handleClickOutside, {
      capture: true,
    });

    return () => {
      document.removeEventListener('mousedown', handleMouseDown, {
        capture: true,
      });
      document.removeEventListener('click', handleClickOutside, {
        capture: true,
      });
      document.removeEventListener('touchstart', handleMouseDown, {
        capture: true,
      });
      document.removeEventListener('touchend', handleClickOutside, {
        capture: true,
      });
    };
  }, [refs, callback, handleClickOutside, handleMouseDown]);
};

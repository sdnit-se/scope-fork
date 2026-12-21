import { useStore } from 'jotai';
import { useEffect } from 'react';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { inboxApi } from './inboxApi';
import {
  inboxUnreadCountState,
  publishUnreadCount,
} from './inboxUnreadCountState';

type Store = ReturnType<typeof useStore>;
const coordinators = new WeakMap<Store, ReturnType<typeof createCoordinator>>();

const createCoordinator = (store: Store) => {
  let subscribers = 0;
  let inFlight: Promise<void> | undefined;
  let timer: ReturnType<typeof setTimeout>;
  const refresh = () => {
    const { epoch, checkedAt, pending } = store.get(inboxUnreadCountState.atom);
    if (pending || inFlight || Date.now() - checkedAt < 60000) return;
    store.set(inboxUnreadCountState.atom, (current) => ({
      ...current,
      checkedAt: Date.now(),
    }));
    inFlight = inboxApi
      .summary()
      .then(
        ({ unreadCount }) =>
          store.set(
            inboxUnreadCountState.atom,
            publishUnreadCount(epoch, unreadCount),
          ),
        () => undefined,
      )
      .finally(() => {
        inFlight = undefined;
      });
  };
  return () => {
    if (++subscribers === 1) {
      timer = setTimeout(refresh, 0);
      window.addEventListener('focus', refresh);
    }
    return () => {
      if (--subscribers === 0) {
        clearTimeout(timer);
        window.removeEventListener('focus', refresh);
      }
    };
  };
};

export const useInboxUnreadCount = () => {
  const store = useStore();
  const { count } = useAtomStateValue(inboxUnreadCountState);
  useEffect(() => {
    const subscribe = coordinators.get(store) ?? createCoordinator(store);
    coordinators.set(store, subscribe);
    return subscribe();
  }, [store]);
  return count;
};

import { useEffect, useEffectEvent } from 'react';
import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
import { inboxApi } from './inboxApi';
import { inboxUnreadCountState } from './inboxUnreadCountState';

export const useInboxUnreadCount = () => {
  const [inboxUnreadCount, setInboxUnreadCount] = useAtomState(
    inboxUnreadCountState,
  );
  const check = useEffectEvent(() => {
    const checkedAt = Date.now();
    if (checkedAt - inboxUnreadCount.checkedAt < 60000) return;
    const epoch = inboxUnreadCount.epoch + 1;
    setInboxUnreadCount({ ...inboxUnreadCount, checkedAt, epoch });
    const publish = (count: number) =>
      setInboxUnreadCount((current) =>
        current.epoch === epoch ? { ...current, count } : current,
      );
    void inboxApi.summary().then(
      (result) => publish(result.unreadCount),
      () => publish(0),
    );
  });
  useEffect(() => {
    const refresh = () => check();
    const timer = setTimeout(refresh, 0);
    window.addEventListener('focus', refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return inboxUnreadCount.count;
};

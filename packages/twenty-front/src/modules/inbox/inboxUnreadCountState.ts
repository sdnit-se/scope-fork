import { type ExtractAtomValue, type useStore } from 'jotai';
import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

export const inboxUnreadCountState = createAtomState({
  key: 'inboxUnreadCountState',
  defaultValue: { count: 0, checkedAt: 0, seq: 0, applied: 0, pending: 0 },
});

type Store = ReturnType<typeof useStore>;
type UnreadState = ExtractAtomValue<typeof inboxUnreadCountState.atom>;

export const reserveUnreadSeq = (store: Store, touchCheckedAt = false) => {
  let reserved = 0;
  store.set(inboxUnreadCountState.atom, (current) => {
    reserved = current.seq + 1;
    return {
      ...current,
      seq: reserved,
      ...(touchCheckedAt ? { checkedAt: Date.now() } : {}),
    };
  });
  return reserved;
};

export const publishUnreadCount =
  (seq: number, count: number) => (current: UnreadState) =>
    seq >= current.applied && !current.pending
      ? { ...current, count, checkedAt: Date.now(), applied: seq }
      : current;

export const adjustUnreadCount =
  (delta: number, pendingChange = 0) =>
  (current: UnreadState) => {
    const next = current.seq + 1;
    return {
      ...current,
      count: Math.max(0, current.count + delta),
      pending: current.pending + pendingChange,
      seq: next,
      applied: next,
    };
  };

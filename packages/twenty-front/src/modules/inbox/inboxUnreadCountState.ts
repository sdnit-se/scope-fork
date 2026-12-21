import { type ExtractAtomValue } from 'jotai';
import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

export const inboxUnreadCountState = createAtomState({
  key: 'inboxUnreadCountState',
  defaultValue: { count: 0, checkedAt: 0, epoch: 0, pending: 0 },
});

type UnreadState = ExtractAtomValue<typeof inboxUnreadCountState.atom>;

export const publishUnreadCount =
  (epoch: number, count: number) => (current: UnreadState) =>
    current.epoch === epoch && !current.pending
      ? { ...current, count, checkedAt: Date.now(), epoch: epoch + 1 }
      : current;

export const adjustUnreadCount =
  (delta: number, pendingChange = 0) =>
  (current: UnreadState) => ({
    ...current,
    count: Math.max(0, current.count + delta),
    pending: current.pending + pendingChange,
    epoch: current.epoch + 1,
  });

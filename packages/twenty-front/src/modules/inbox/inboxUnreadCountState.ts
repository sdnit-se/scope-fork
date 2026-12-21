import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

export const inboxUnreadCountState = createAtomState({
  key: 'inboxUnreadCountState',
  defaultValue: { count: 0, checkedAt: 0, epoch: 0 },
});

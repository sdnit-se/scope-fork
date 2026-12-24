import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

export const menuChoiceSaveQueueState = createAtomState<Promise<void>>({
  key: 'menuChoiceSaveQueueState',
  defaultValue: Promise.resolve(),
});

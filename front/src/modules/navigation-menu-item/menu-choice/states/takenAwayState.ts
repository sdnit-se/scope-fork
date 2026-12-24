import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

/** The shared entries that somebody has taken away for themselves, and the entry of their own that says so once there is one. */
export const takenAwayState = createAtomState<{ id?: string; ids: string[] }>({
  key: 'takenAwayState',
  defaultValue: { ids: [] },
});

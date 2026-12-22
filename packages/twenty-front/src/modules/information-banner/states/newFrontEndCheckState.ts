import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

export const newFrontEndCheckState = createAtomState<{
  lastCheckedAt: number;
  isNewFrontEndAvailable: boolean;
}>({
  key: 'newFrontEndCheckState',
  defaultValue: { lastCheckedAt: 0, isNewFrontEndAvailable: false },
});

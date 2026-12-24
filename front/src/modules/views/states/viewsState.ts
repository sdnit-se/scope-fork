import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';
import { type View } from '@/views/types/View';

export const viewsState = createAtomState<View[]>({
  key: 'viewsState',
  defaultValue: [],
});

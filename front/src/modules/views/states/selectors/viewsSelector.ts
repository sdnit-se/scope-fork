import { metadataStoreState } from '@/metadata-store/states/metadataStoreState';
import { createAtomSelector } from '@/ui/utilities/state/jotai/utils/createAtomSelector';
import { type View } from '@/views/types/View';

export const viewsSelector = createAtomSelector<View[]>({
  key: 'viewsSelector',
  get: ({ get }) => get(metadataStoreState, 'views').current as View[],
});

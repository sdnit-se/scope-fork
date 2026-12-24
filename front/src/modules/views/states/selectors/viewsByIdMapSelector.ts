import { createAtomSelector } from '@/ui/utilities/state/jotai/utils/createAtomSelector';
import { viewsSelector } from '@/views/states/selectors/viewsSelector';
import { type View } from '@/views/types/View';

export const viewsByIdMapSelector = createAtomSelector<
  Map<string, View>
>({
  key: 'viewsByIdMapSelector',
  get: ({ get }) => new Map(get(viewsSelector).map((view) => [view.id, view])),
});

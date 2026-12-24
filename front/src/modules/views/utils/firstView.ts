import { isStandIn } from '@/start/arrangement';
import { type View } from '@/views/types/View';

/** The view that a list opens with: the first that somebody has made, or else the one of everything. */
export const firstView = (views: View[], kind: string | undefined) =>
  views
    .filter((view) => view.kind === kind)
    .toSorted(
      (a, b) =>
        Number(isStandIn(a.id)) - Number(isStandIn(b.id)) ||
        a.position - b.position ||
        a.id.localeCompare(b.id),
    )
    .at(0);

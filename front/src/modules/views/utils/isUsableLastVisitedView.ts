import { type View } from '@/views/types/View';
import { ViewKey } from '@/views/types/ViewKey';

/** Whether to go back to the view that somebody had open last. The one of everything is where they come anyway. */
export const isUsableLastVisitedView = ({
  lastVisitedView,
}: {
  lastVisitedView: Pick<View, 'key'> | undefined;
}): boolean =>
  lastVisitedView !== undefined && lastVisitedView.key !== ViewKey.INDEX;

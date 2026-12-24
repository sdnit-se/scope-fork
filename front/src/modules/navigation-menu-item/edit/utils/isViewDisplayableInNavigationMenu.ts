import { type View } from '@/views/types/View';
import { ViewVisibility } from '~/types/old';

/** Everybody sees the menu, so a view that is somebody's own does not go there. */
export const isViewDisplayableInNavigationMenu = (view: View): boolean =>
  view.visibility === ViewVisibility.WORKSPACE;

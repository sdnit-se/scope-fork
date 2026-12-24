import { type ViewKey } from '@/views/types/ViewKey';
import { type ViewType } from '@/views/types/ViewType';
import { type ViewVisibility } from '~/types/old';

/** A view of a list, for the menu and for whoever goes to one. The list itself reads more of it in `lists/view.ts`. */
export type View = {
  id: string;
  name: string;
  icon: string;
  /** The one of everything that a kind has until somebody has made another. */
  key: ViewKey | null;
  type: ViewType;
  objectMetadataId: string;
  position: number;
  visibility: ViewVisibility;
  /** The fields it shows, in order. */
  columns: string[];
};

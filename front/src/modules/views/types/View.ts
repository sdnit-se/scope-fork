import { type ViewType } from '@/views/types/ViewType';

/** A view of a list, for the menu and for whoever goes to one. The list itself reads more of it in `lists/view.ts`. */
export type View = {
  id: string;
  name: string;
  icon: string;
  type: ViewType;
  kind: string;
  position: number;
  /** Whether it is somebody's own, which nobody else sees. */
  isOwn: boolean;
  /** The fields it shows, in order. */
  columns: string[];
};

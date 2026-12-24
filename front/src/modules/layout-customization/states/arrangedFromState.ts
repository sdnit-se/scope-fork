import { atom } from 'jotai';

import { type Page } from '@/records/page/pages';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

/** The menu and the pages as they were when somebody began to arrange them, which may not be how they are when they save. */
export const arrangedFromState = atom<{
  items: NavigationMenuItem[];
  pages: Page[];
} | null>(null);

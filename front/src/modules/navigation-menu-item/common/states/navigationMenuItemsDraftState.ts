import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

export const navigationMenuItemsDraftState = createAtomState<
  NavigationMenuItem[] | null
>({
  key: 'navigationMenuItemsDraftState',
  defaultValue: null,
});

import { capitalize } from 'twenty-shared/utils';
import { useTheme } from 'twenty-ui/theme';

import { type CommandMenuItemSectionContext } from '@/command-menu-item/types/CommandMenuItemSectionContext';
import { useContextStoreKind } from '@/context-store/hooks/useContextStoreKind';
import { KindIcon } from '@/records/KindIcon';
import { word } from '~/areas/word';

export const useCommandMenuItemObjectSectionContext = ():
  CommandMenuItemSectionContext | undefined => {
  const theme = useTheme();
  const kind = useContextStoreKind();

  return (
    kind && {
      icon: <KindIcon kind={kind} size={theme.icon.size.md} />,
      label: capitalize(word(kind.words)),
    }
  );
};

import { sidePanelPageInfoSelector } from '@/side-panel/states/sidePanelPageInfoSelector';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useEffect } from 'react';
import { SidePanelPages } from 'twenty-shared/types';

type SidePanelTopBarInputFocusEffectProps = {
  inputRef: React.RefObject<HTMLInputElement | null>;
};

export const SidePanelTopBarInputFocusEffect = ({
  inputRef,
}: SidePanelTopBarInputFocusEffectProps) => {
  const { page: sidePanelPage, instanceId } = useAtomStateValue(
    sidePanelPageInfoSelector,
  );

  useEffect(() => {
    if (
      sidePanelPage === SidePanelPages.CommandMenuDisplay ||
      sidePanelPage === SidePanelPages.SearchRecords
    ) {
      // Whoever opens it again while it stands there has the box again, and looks for something else than before.
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [sidePanelPage, instanceId, inputRef]);

  return null;
};

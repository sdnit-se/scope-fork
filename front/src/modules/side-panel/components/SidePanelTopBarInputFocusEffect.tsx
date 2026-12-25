import { sidePanelPageInfoSelector } from '@/side-panel/states/sidePanelPageInfoSelector';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useEffect, useRef } from 'react';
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

  const before = useRef<typeof sidePanelPage>(undefined);

  useEffect(() => {
    if (
      sidePanelPage === SidePanelPages.CommandMenuDisplay ||
      sidePanelPage === SidePanelPages.SearchRecords
    ) {
      inputRef.current?.focus();
    }
    // Whoever opens the search anew while it stands there looks for something else. Whoever comes to it with some words goes on with those.
    if (
      before.current === SidePanelPages.SearchRecords &&
      sidePanelPage === SidePanelPages.SearchRecords
    ) {
      inputRef.current?.select();
    }
    before.current = sidePanelPage;
  }, [sidePanelPage, instanceId, inputRef]);

  return null;
};

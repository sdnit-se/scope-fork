import { SidePanelObjectFilterDropdown } from '@/side-panel/components/SidePanelObjectFilterDropdown';
import { sidePanelPageInfoSelector } from '@/side-panel/states/sidePanelPageInfoSelector';
import { sidePanelSearchObjectFilterState } from '@/side-panel/states/sidePanelSearchObjectFilterState';
import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { type RefObject } from 'react';
import { SidePanelPages } from 'twenty-shared/types';

export const SidePanelTopBarRightCornerIcon = ({
  inputRef,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
}) => {
  const sidePanelPage = useAtomStateValue(sidePanelPageInfoSelector).page;
  const [sidePanelSearchObjectFilter, setSidePanelSearchObjectFilter] =
    useAtomState(sidePanelSearchObjectFilterState);

  if (sidePanelPage !== SidePanelPages.SearchRecords) {
    return null;
  }

  return (
    <SidePanelObjectFilterDropdown
      selectedObjectNameSingular={sidePanelSearchObjectFilter}
      onSelectObject={setSidePanelSearchObjectFilter}
      inputRef={inputRef}
    />
  );
};

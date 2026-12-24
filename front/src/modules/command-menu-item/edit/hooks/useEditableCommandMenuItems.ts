import { commandMenuItemsDraftState } from '@/command-menu-item/edit/states/commandMenuItemsDraftState';
import { useCurrentCommandMenuContextApi } from '@/command-menu-item/hooks/useCurrentCommandMenuContextApi';
import { areWholeViewCommandsBlockedComponentSelector } from '@/command-menu-item/states/areWholeViewCommandsBlockedComponentSelector';
import { doesCommandMenuItemMatchObjectMetadataId } from '@/command-menu-item/utils/doesCommandMenuItemMatchObjectMetadataId';
import { doesCommandMenuItemMatchPageType } from '@/command-menu-item/utils/doesCommandMenuItemMatchPageType';
import { doesCommandMenuItemMatchSelectionState } from '@/command-menu-item/utils/doesCommandMenuItemMatchSelectionState';
import { useAtomComponentSelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentSelectorValue';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useMemo } from 'react';
import { CommandMenuItemAvailabilityType } from '~/generated-metadata/graphql';

export const useEditableCommandMenuItems = () => {
  const commandMenuContextApi = useCurrentCommandMenuContextApi();
  const commandMenuItemsDraft = useAtomStateValue(commandMenuItemsDraftState);
  const blockWholeView = useAtomComponentSelectorValue(
    areWholeViewCommandsBlockedComponentSelector,
  );

  return useMemo(() => {
    const currentObjectMetadataItemId =
      commandMenuContextApi.objectMetadataItem.id;
    const hasSelectedRecords =
      commandMenuContextApi.numberOfSelectedRecords > 0;

    return (commandMenuItemsDraft ?? [])
      .filter(
        doesCommandMenuItemMatchObjectMetadataId(currentObjectMetadataItemId),
      )
      .filter(doesCommandMenuItemMatchPageType(commandMenuContextApi.pageType))
      .filter(
        doesCommandMenuItemMatchSelectionState(
          hasSelectedRecords,
          blockWholeView,
        ),
      )
      .filter(
        (item) =>
          item.availabilityType !== CommandMenuItemAvailabilityType.FALLBACK,
      )
      .sort(
        (firstItem, secondItem) => firstItem.position - secondItem.position,
      );
  }, [
    blockWholeView,
    commandMenuItemsDraft,
    commandMenuContextApi,
  ]);
};

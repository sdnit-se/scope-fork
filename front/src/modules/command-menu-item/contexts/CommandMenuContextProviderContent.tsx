import { REMOVED_ENGINE_COMPONENT_KEYS } from '@/command-menu-item/constants/RemovedEngineComponentKeys';
import { useGlobalRecordCreationCommandMenuItems } from '@/command-menu-item/hooks/useGlobalRecordCreationCommandMenuItems';
import { CommandMenuItemContainerType } from '@/command-menu-item/types/CommandMenuItemContainerType';
import {
  CommandMenuContext,
  type CommandMenuContextType,
} from '@/command-menu-item/contexts/CommandMenuContext';
import { commandMenuItemsDraftState } from '@/command-menu-item/edit/states/commandMenuItemsDraftState';
import { commandMenuItemsSelector } from '@/command-menu-item/states/commandMenuItemsSelector';
import { areWholeViewCommandsBlockedComponentSelector } from '@/command-menu-item/states/areWholeViewCommandsBlockedComponentSelector';
import { doesCommandMenuItemMatchObjectMetadataId } from '@/command-menu-item/utils/doesCommandMenuItemMatchObjectMetadataId';
import { doesCommandMenuItemMatchPageLayoutId } from '@/command-menu-item/utils/doesCommandMenuItemMatchPageLayoutId';
import { resolveCommandMenuItemPinning } from '@/command-menu-item/utils/resolveCommandMenuItemPinning';
import { doesCommandMenuItemMatchPageType } from '@/command-menu-item/utils/doesCommandMenuItemMatchPageType';
import { doesCommandMenuItemMatchSelectionState } from '@/command-menu-item/utils/doesCommandMenuItemMatchSelectionState';
import { getCommandMenuContextApiForContainerType } from '@/command-menu-item/utils/getCommandMenuContextApiForContainerType';
import { mergeGlobalRecordCreationCommandMenuItems } from '@/command-menu-item/utils/mergeGlobalRecordCreationCommandMenuItems';
import { useIsLayoutCustomizationAllowedOnCurrentPage } from '@/layout-customization/hooks/useIsLayoutCustomizationAllowedOnCurrentPage';
import {
  currentPageLayoutIdState,
  PageLayoutIdContext,
} from '@/page-layout/states/currentPageLayoutIdState';
import { useAtomComponentSelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentSelectorValue';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useContext, useMemo } from 'react';
import { isString } from '@sniptt/guards';
import { type CommandMenuContextApi } from 'twenty-shared/types';
import { evaluateConditionalAvailabilityExpression } from 'twenty-shared/utils';
import { areaButtons } from '~/areas/buttons';
import { EngineComponentKey } from '~/generated-metadata/graphql';

type CommandMenuContextProviderContentProps = {
  displayType: CommandMenuContextType['displayType'];
  containerType: CommandMenuContextType['containerType'];
  children: React.ReactNode;
  commandMenuContextApi: CommandMenuContextApi;
  isInPreviewMode: boolean;
};

export const CommandMenuContextProviderContent = ({
  displayType,
  containerType,
  children,
  commandMenuContextApi,
  isInPreviewMode,
}: CommandMenuContextProviderContentProps) => {
  const commandMenuItems = useAtomStateValue(commandMenuItemsSelector);
  const {
    hasGlobalRecordCreationCommandTemplate,
    globalRecordCreationCommandMenuItems,
  } = useGlobalRecordCreationCommandMenuItems(commandMenuItems);
  const shouldDisplayGlobalRecordCreationCommands =
    containerType === CommandMenuItemContainerType.CommandMenuList &&
    hasGlobalRecordCreationCommandTemplate;
  const isLayoutCustomizationAllowedOnCurrentPage =
    useIsLayoutCustomizationAllowedOnCurrentPage();
  const commandMenuItemsDraft = useAtomStateValue(commandMenuItemsDraftState);
  const blockWholeView = useAtomComponentSelectorValue(
    areWholeViewCommandsBlockedComponentSelector,
  );
  const currentPageLayoutId = useAtomStateValue(currentPageLayoutIdState);
  const pageLayoutIdFromContext = useContext(PageLayoutIdContext);
  const effectivePageLayoutId =
    pageLayoutIdFromContext === undefined
      ? currentPageLayoutId
      : pageLayoutIdFromContext;

  const commandMenuContextApiForAvailability = useMemo(
    () =>
      getCommandMenuContextApiForContainerType({
        commandMenuContextApi,
        containerType,
      }),
    [commandMenuContextApi, containerType],
  );

  const filteredCommandMenuItems = useMemo(() => {
    const currentObjectMetadataItemId =
      commandMenuContextApi.objectMetadataItem.id;
    const hasSelectedRecords =
      commandMenuContextApi.numberOfSelectedRecords > 0;
    const commandMenuItemsToDisplay = isInPreviewMode
      ? (commandMenuItemsDraft ?? commandMenuItems)
      : commandMenuItems;

    const contextCommandMenuItems = [
      ...commandMenuItemsToDisplay,
      ...areaButtons(commandMenuContextApiForAvailability),
    ]
      .filter(
        (item) => !REMOVED_ENGINE_COMPONENT_KEYS.has(item.engineComponentKey),
      )
      .filter(
        (item) =>
          item.engineComponentKey !==
            EngineComponentKey.EDIT_RECORD_PAGE_LAYOUT ||
          isLayoutCustomizationAllowedOnCurrentPage,
      )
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
      .filter(doesCommandMenuItemMatchPageLayoutId(effectivePageLayoutId))
      .filter((item) =>
        evaluateConditionalAvailabilityExpression(
          item.conditionalAvailabilityExpression,
          commandMenuContextApiForAvailability,
        ),
      )
      .map((item) =>
        resolveCommandMenuItemPinning(
          item,
          commandMenuContextApiForAvailability,
        ),
      );

    return mergeGlobalRecordCreationCommandMenuItems({
      commandMenuItems: contextCommandMenuItems,
      contextObjectMetadataId: isString(currentObjectMetadataItemId)
        ? currentObjectMetadataItemId
        : undefined,
      globalRecordCreationCommandMenuItems,
      shouldDisplayGlobalRecordCreationCommands,
    });
  }, [
    blockWholeView,
    commandMenuContextApi,
    commandMenuContextApiForAvailability,
    globalRecordCreationCommandMenuItems,
    shouldDisplayGlobalRecordCreationCommands,
    commandMenuItems,
    commandMenuItemsDraft,
    effectivePageLayoutId,
    isInPreviewMode,
    isLayoutCustomizationAllowedOnCurrentPage,
  ]);

  return (
    <CommandMenuContext.Provider
      value={{
        displayType,
        containerType,
        commandMenuItems: filteredCommandMenuItems,
        commandMenuContextApi,
        isInPreviewMode,
      }}
    >
      {children}
    </CommandMenuContext.Provider>
  );
};

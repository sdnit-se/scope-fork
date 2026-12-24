import { resolveCommandMenuItemSection } from '@/command-menu-item/utils/resolveCommandMenuItemSection';
import {
  CommandMenuItemAvailabilityType,
  type CommandMenuItemFieldsFragment,
} from '~/generated-metadata/graphql';

export const doesCommandMenuItemMatchSelectionState =
  (hasSelectedRecords: boolean, blockWholeView = false) =>
  (item: CommandMenuItemFieldsFragment) => {
    if (resolveCommandMenuItemSection(item) === 'CURRENT_VIEW') {
      return !hasSelectedRecords && !blockWholeView;
    }

    return (
      item.availabilityType !==
        CommandMenuItemAvailabilityType.RECORD_SELECTION || hasSelectedRecords
    );
  };

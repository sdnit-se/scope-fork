import { ContextStorePageType } from 'twenty-shared/types';

import { type CommandMenuContextApi } from '@/command-menu-item/types/CommandMenuContextApi';

export const EMPTY_COMMAND_MENU_CONTEXT_API: CommandMenuContextApi = {
  pageType: ContextStorePageType.Index,
  isInSidePanel: false,
  isLayoutCustomizationModeEnabled: false,
  favoriteRecordIds: [],
  isSelectAll: false,
  numberOfSelectedRecords: 0,
  selectedRecords: [],
  permissionFlags: {},
};

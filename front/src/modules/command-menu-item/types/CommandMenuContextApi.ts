import { type Kind } from 'scope';
import {
  type ContextStorePageType,
  type ObjectRecord,
} from 'twenty-shared/types';

/** What a button is told to know whether it belongs where somebody is. */
export type CommandMenuContextApi = {
  pageType: ContextStorePageType;
  isInSidePanel: boolean;
  isLayoutCustomizationModeEnabled: boolean;
  favoriteRecordIds: string[];
  isSelectAll: boolean;
  numberOfSelectedRecords: number;
  selectedRecords: ObjectRecord[];
  permissionFlags: Record<string, boolean>;
  /** The kind whose list or record is on the screen. */
  kind?: Kind;
};

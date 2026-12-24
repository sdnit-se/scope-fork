import { type Kind } from 'scope';

import { type ContextStoreTargetedRecordsRule } from '@/context-store/states/contextStoreTargetedRecordsRuleComponentState';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';

/** What a button is told when it is pressed: where, and what it is about. It stays so, whatever is selected meanwhile. */
export type HeadlessCommandContextApi = {
  contextStoreInstanceId: string;
  kind?: Kind;
  targetedRecordsRule: ContextStoreTargetedRecordsRule;
  selectedRecords: ObjectRecord[];
};

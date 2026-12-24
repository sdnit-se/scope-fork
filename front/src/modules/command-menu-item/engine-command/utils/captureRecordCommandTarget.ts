import { atom } from 'jotai';
import type { Store } from 'jotai/vanilla/store';
import { isDefined } from 'twenty-shared/utils';

import { contextStoreCurrentObjectMetadataItemIdComponentState } from '@/context-store/states/contextStoreCurrentObjectMetadataItemIdComponentState';
import { contextStoreCurrentViewIdComponentState } from '@/context-store/states/contextStoreCurrentViewIdComponentState';
import { contextStoreTargetedRecordsRuleComponentState } from '@/context-store/states/contextStoreTargetedRecordsRuleComponentState';
import { currentRecordFilterGroupsComponentState } from '@/object-record/record-filter-group/states/currentRecordFilterGroupsComponentState';
import { anyFieldFilterRelatedRecordFiltersComponentState } from '@/object-record/record-filter/states/anyFieldFilterRelatedRecordFiltersComponentState';
import { anyFieldFilterValueComponentState } from '@/object-record/record-filter/states/anyFieldFilterValueComponentState';
import { currentRecordFiltersComponentState } from '@/object-record/record-filter/states/currentRecordFiltersComponentState';
import { hasUserSelectedAllRecordsComponentState } from '@/object-record/record-selection/states/hasUserSelectedAllRecordsComponentState';
import { selectedRecordIdsComponentSelector } from '@/object-record/record-selection/states/selectors/selectedRecordIdsComponentSelector';
import { isDeeplyEqual } from '~/utils/isDeeplyEqual';

export const captureRecordCommandTarget = (
  store: Store,
  contextStoreInstanceId: string,
  recordIndexId: string | null,
) => {
  const context = { instanceId: contextStoreInstanceId };
  const index = isDefined(recordIndexId) ? { instanceId: recordIndexId } : null;
  const target = atom((get) => [
    get(
      contextStoreCurrentObjectMetadataItemIdComponentState.atomFamily(context),
    ),
    get(contextStoreCurrentViewIdComponentState.atomFamily(context)),
    get(contextStoreTargetedRecordsRuleComponentState.atomFamily(context)),
    index && get(hasUserSelectedAllRecordsComponentState.atomFamily(index)),
    index && get(selectedRecordIdsComponentSelector.selectorFamily(index)),
    index && get(currentRecordFiltersComponentState.atomFamily(index)),
    index && get(currentRecordFilterGroupsComponentState.atomFamily(index)),
    index && get(anyFieldFilterValueComponentState.atomFamily(index)),
    index &&
      get(anyFieldFilterRelatedRecordFiltersComponentState.atomFamily(index)),
  ]);
  const original = store.get(target);

  return atom((get) => isDeeplyEqual(get(target), original));
};

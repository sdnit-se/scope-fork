import { atom, useStore } from 'jotai';
import { useCallback } from 'react';
import { isDefined } from 'twenty-shared/utils';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { contextStoreCurrentObjectMetadataItemIdComponentState } from '@/context-store/states/contextStoreCurrentObjectMetadataItemIdComponentState';
import { contextStoreTargetedRecordsRuleComponentState } from '@/context-store/states/contextStoreTargetedRecordsRuleComponentState';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { kindOf, kindsState } from '@/records/kinds';

/** The buttons that are at work, by their names. Each rests until it is done. */
export const pressedState = atom<Map<string, HeadlessCommandContextApi>>(
  new Map(),
);

/** Presses a button over what the page with that id shows. */
export const usePressed = () => {
  const store = useStore();

  return useCallback(
    (name: string, contextStoreInstanceId: string) => {
      const page = { instanceId: contextStoreInstanceId };
      const kind = store.get(
        contextStoreCurrentObjectMetadataItemIdComponentState.atomFamily(page),
      );
      const targetedRecordsRule = store.get(
        contextStoreTargetedRecordsRuleComponentState.atomFamily(page),
      );
      const ids =
        targetedRecordsRule.mode === 'selection'
          ? targetedRecordsRule.selectedRecordIds
          : [];
      const here: HeadlessCommandContextApi = {
        contextStoreInstanceId,
        kind: kindOf(store.get(kindsState), kind),
        targetedRecordsRule,
        selectedRecords: ids
          .map((id) => store.get(recordStoreFamilyState.atomFamily(id)))
          .filter(isDefined),
      };
      store.set(pressedState, (was) =>
        was.has(name) ? was : new Map(was).set(name, here),
      );
    },
    [store],
  );
};

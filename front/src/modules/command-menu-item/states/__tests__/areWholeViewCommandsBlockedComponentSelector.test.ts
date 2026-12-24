import { createStore } from 'jotai';

import { areWholeViewCommandsBlockedComponentSelector } from '@/command-menu-item/states/areWholeViewCommandsBlockedComponentSelector';
import { contextStoreNumberOfSelectedRecordsComponentState } from '@/context-store/states/contextStoreNumberOfSelectedRecordsComponentState';
import { contextStoreTargetedRecordsRuleComponentState } from '@/context-store/states/contextStoreTargetedRecordsRuleComponentState';

it('allows whole-view commands after the last tick is cleared by hand', () => {
  const store = createStore();
  const context = { instanceId: 'people' };
  const rule =
    contextStoreTargetedRecordsRuleComponentState.atomFamily(context);
  const count =
    contextStoreNumberOfSelectedRecordsComponentState.atomFamily(context);
  const blocked =
    areWholeViewCommandsBlockedComponentSelector.selectorFamily(context);

  store.set(rule, { mode: 'exclusion', excludedRecordIds: [] });
  store.set(count, 1);
  expect(store.get(blocked)).toBe(true);

  store.set(rule, { mode: 'exclusion', excludedRecordIds: ['last'] });
  store.set(count, 0);
  expect(store.get(blocked)).toBe(false);
});

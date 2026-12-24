import { useContext } from 'react';
import {
  isDefined,
  isNonEmptyArray,
  isNonEmptyString,
} from 'twenty-shared/utils';

import { CommandMenuContext } from '@/command-menu-item/contexts/CommandMenuContext';
import { CommandMenuItemSelectionRecordStack } from '@/command-menu-item/display/components/CommandMenuItemSelectionRecordStack';
import { type CommandMenuItemSectionContext } from '@/command-menu-item/types/CommandMenuItemSectionContext';
import { useContextStoreKind } from '@/context-store/hooks/useContextStoreKind';
import { contextStoreRecordIdsInSelectionOrderComponentState } from '@/context-store/states/contextStoreRecordIdsInSelectionOrderComponentState';
import { contextStoreTargetedRecordsRuleComponentState } from '@/context-store/states/contextStoreTargetedRecordsRuleComponentState';
import { orderRecordIdsBySelection } from '@/context-store/utils/orderRecordIdsBySelection';
import { recordStoreRecordsSelector } from '@/object-record/record-store/states/selectors/recordStoreRecordsSelector';
import { nameOf } from '@/records/values';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { useAtomFamilySelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilySelectorValue';
import { word } from '~/areas/word';

const MAX_STACKED_RECORDS = 3;

export const useCommandMenuItemSelectionSectionContext = ():
  CommandMenuItemSectionContext | undefined => {
  const { commandMenuContextApi } = useContext(CommandMenuContext);
  const kind = useContextStoreKind();

  const contextStoreTargetedRecordsRule = useAtomComponentStateValue(
    contextStoreTargetedRecordsRuleComponentState,
  );

  // Select-all targets records that may not be loaded, so only an explicit
  // selection has avatars to show.
  const selectedRecordIds =
    contextStoreTargetedRecordsRule.mode === 'selection'
      ? contextStoreTargetedRecordsRule.selectedRecordIds
      : [];

  const contextStoreRecordIdsInSelectionOrder = useAtomComponentStateValue(
    contextStoreRecordIdsInSelectionOrderComponentState,
  );

  // Pages that do not track the selection order fall back on view order.
  const recordIdsInSelectionOrder = orderRecordIdsBySelection({
    previousRecordIdsInSelectionOrder: contextStoreRecordIdsInSelectionOrder,
    selectedRecordIds,
  });

  const recordIdsWithAvatar =
    recordIdsInSelectionOrder.slice(-MAX_STACKED_RECORDS);

  const records = useAtomFamilySelectorValue(recordStoreRecordsSelector, {
    recordIds: recordIdsWithAvatar,
  });

  const { numberOfSelectedRecords } = commandMenuContextApi;

  if (!isDefined(kind) || numberOfSelectedRecords === 0) {
    return undefined;
  }

  const [firstRecord] = records;

  const singleRecordName =
    numberOfSelectedRecords === 1 && isDefined(firstRecord)
      ? nameOf(kind, firstRecord)
      : undefined;

  const label = isNonEmptyString(singleRecordName)
    ? singleRecordName
    : `${numberOfSelectedRecords} ${word(numberOfSelectedRecords === 1 ? (kind.single ?? kind.words) : kind.words)}`;

  return {
    icon: isNonEmptyArray(records) ? (
      <CommandMenuItemSelectionRecordStack kind={kind} records={records} />
    ) : undefined,
    label,
  };
};

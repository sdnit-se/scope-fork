import { allRecordsSelectedStatusComponentSelector } from '@/object-record/record-selection/states/selectors/allRecordsSelectedStatusComponentSelector';
import { RecordTableComponentInstanceContext } from '@/object-record/record-table/states/context/RecordTableComponentInstanceContext';
import { isRecordTableSelectModeComponentState } from '@/object-record/record-table/states/isRecordTableSelectModeComponentState';
import { createAtomComponentSelector } from '@/ui/utilities/state/jotai/utils/createAtomComponentSelector';

export const isRecordTableSelectingComponentSelector =
  createAtomComponentSelector<boolean>({
    key: 'isRecordTableSelectingComponentSelector',
    componentInstanceContext: RecordTableComponentInstanceContext,
    get:
      ({ instanceId }) =>
      ({ get }) =>
        get(isRecordTableSelectModeComponentState, { instanceId }) ||
        get(allRecordsSelectedStatusComponentSelector, { instanceId }) !==
          'none',
  });

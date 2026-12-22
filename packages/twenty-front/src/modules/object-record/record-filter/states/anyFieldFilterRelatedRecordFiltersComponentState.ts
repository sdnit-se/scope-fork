import { RecordFiltersComponentInstanceContext } from '@/object-record/record-filter/states/context/RecordFiltersComponentInstanceContext';
import { createAtomComponentState } from '@/ui/utilities/state/jotai/utils/createAtomComponentState';
import { type RecordGqlOperationFilter } from 'twenty-shared/types';

export const anyFieldFilterRelatedRecordFiltersComponentState =
  createAtomComponentState<
    Record<string, { filterValue: string; filter: RecordGqlOperationFilter }>
  >({
    key: 'anyFieldFilterRelatedRecordFiltersComponentState',
    defaultValue: {},
    componentInstanceContext: RecordFiltersComponentInstanceContext,
  });

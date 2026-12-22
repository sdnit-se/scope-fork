import { RecordFiltersComponentInstanceContext } from '@/object-record/record-filter/states/context/RecordFiltersComponentInstanceContext';
import { createAtomComponentState } from '@/ui/utilities/state/jotai/utils/createAtomComponentState';

export const viewBarSearchDraftComponentState = createAtomComponentState<
  string | null
>({
  key: 'viewBarSearchDraftComponentState',
  defaultValue: null,
  componentInstanceContext: RecordFiltersComponentInstanceContext,
});

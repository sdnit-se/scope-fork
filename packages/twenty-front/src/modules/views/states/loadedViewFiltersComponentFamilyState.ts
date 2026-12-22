import { RecordFiltersComponentInstanceContext } from '@/object-record/record-filter/states/context/RecordFiltersComponentInstanceContext';
import { createAtomComponentFamilyState } from '@/ui/utilities/state/jotai/utils/createAtomComponentFamilyState';
import { type ViewFilter } from '@/views/types/ViewFilter';

export const loadedViewFiltersComponentFamilyState =
  createAtomComponentFamilyState<ViewFilter[] | undefined, { viewId?: string }>(
    {
      key: 'loadedViewFiltersComponentFamilyState',
      defaultValue: undefined,
      componentInstanceContext: RecordFiltersComponentInstanceContext,
    },
  );

import { type ViewFilter } from '@/views/types/ViewFilter';
import { areViewFilterListsDifferent } from '@/views/utils/areViewFilterListsDifferent';
import { isDefined } from 'twenty-shared/utils';

export const getRecordFiltersSyncWithSavedView = ({
  loadedViewFilters,
  savedViewFilters,
  viewFiltersFromCurrentRecordFilters,
}: {
  loadedViewFilters: ViewFilter[] | undefined;
  savedViewFilters: ViewFilter[];
  viewFiltersFromCurrentRecordFilters: ViewFilter[];
}): 'none' | 'follow' | 'keep-unsaved' => {
  if (
    !isDefined(loadedViewFilters) ||
    !areViewFilterListsDifferent(loadedViewFilters, savedViewFilters)
  ) {
    return 'none';
  }

  return areViewFilterListsDifferent(
    loadedViewFilters,
    viewFiltersFromCurrentRecordFilters,
  )
    ? 'keep-unsaved'
    : 'follow';
};

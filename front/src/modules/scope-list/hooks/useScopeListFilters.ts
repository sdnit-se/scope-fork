import { useMemo } from 'react';
import { RecordFilterGroupLogicalOperator } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { currentRecordFilterGroupsComponentState } from '@/object-record/record-filter-group/states/currentRecordFilterGroupsComponentState';
import { currentRecordFiltersComponentState } from '@/object-record/record-filter/states/currentRecordFiltersComponentState';
import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { type Filter } from '~/generated/scope';

export const useScopeListFilters = () => {
  const { objectMetadataItem } = useRecordIndexContextOrThrow();
  const currentRecordFilters = useAtomComponentStateValue(
    currentRecordFiltersComponentState,
  );
  const currentRecordFilterGroups = useAtomComponentStateValue(
    currentRecordFilterGroupsComponentState,
  );

  return useMemo(() => {
    const isOneAndGroup =
      currentRecordFilterGroups.length <= 1 &&
      currentRecordFilterGroups.every(
        (recordFilterGroup) =>
          recordFilterGroup.logicalOperator ===
          RecordFilterGroupLogicalOperator.AND,
      );

    if (!isOneAndGroup) {
      return undefined;
    }

    const filters: Filter[] = [];

    for (const recordFilter of currentRecordFilters) {
      const field = objectMetadataItem.fields.find(
        (objectField) => objectField.id === recordFilter.fieldMetadataId,
      );

      if (
        !isDefined(field) ||
        isDefined(recordFilter.relationTargetFieldMetadataId)
      ) {
        return undefined;
      }

      filters.push({
        field: field.name,
        operand: recordFilter.operand,
        value: recordFilter.value,
        subFieldName: recordFilter.subFieldName ?? null,
      });
    }

    return filters;
  }, [currentRecordFilters, currentRecordFilterGroups, objectMetadataItem]);
};

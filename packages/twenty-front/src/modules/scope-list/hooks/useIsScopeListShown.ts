import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { doNotTranslate } from 'twenty-shared/i18n';
import { isDefined } from 'twenty-shared/utils';

import { visibleRecordFieldsComponentSelector } from '@/object-record/record-field/states/visibleRecordFieldsComponentSelector';
import { hasRecordGroupsComponentSelector } from '@/object-record/record-group/states/selectors/hasRecordGroupsComponentSelector';
import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { recordIndexViewTypeState } from '@/object-record/record-index/states/recordIndexViewTypeState';
import { currentRecordSortsComponentState } from '@/object-record/record-sort/states/currentRecordSortsComponentState';
import { SCOPE_LIST_DRAWN_FIELD_TYPES } from '@/scope-list/constants/ScopeListDrawnFieldTypes';
import { useScopeListFilters } from '@/scope-list/hooks/useScopeListFilters';
import { useAtomComponentSelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentSelectorValue';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { ViewType } from '@/views/types/ViewType';

const DEFAULT_IS_SCOPE_LIST_ON = true;
const STORAGE_KEY = doNotTranslate('twenty-scope-list');

const readIsScopeListOn = () => {
  try {
    const choice = localStorage.getItem(STORAGE_KEY);
    if (choice === 'on') return true;
    if (choice === 'table') return false;
    return DEFAULT_IS_SCOPE_LIST_ON;
  } catch {
    return DEFAULT_IS_SCOPE_LIST_ON;
  }
};

let isScopeListOn = readIsScopeListOn();

const rememberIsScopeListOn = (isOn: boolean) => {
  isScopeListOn = isOn;

  try {
    localStorage.setItem(STORAGE_KEY, isOn ? 'on' : 'table');
  } catch {
    return;
  }
};

export const useIsScopeListShown = (): boolean | undefined => {
  const [searchParams] = useSearchParams();
  const { objectMetadataItem, recordIndexId } = useRecordIndexContextOrThrow();
  const recordIndexViewType = useAtomComponentStateValue(
    recordIndexViewTypeState,
    recordIndexId,
  );
  const currentRecordSorts = useAtomComponentStateValue(
    currentRecordSortsComponentState,
  );
  const scopeListFilters = useScopeListFilters();
  const hasRecordGroups = useAtomComponentSelectorValue(
    hasRecordGroupsComponentSelector,
  );
  const visibleRecordFields = useAtomComponentSelectorValue(
    visibleRecordFieldsComponentSelector,
  );
  const list = searchParams.get('list');

  const choice =
    list === 'scope' || list === 'table' ? list === 'scope' : undefined;

  useEffect(() => {
    if (isDefined(choice)) {
      rememberIsScopeListOn(choice);
    }
  }, [choice]);

  const drawsEveryColumn = visibleRecordFields.every((recordField) => {
    const fieldMetadataItem = objectMetadataItem.fields.find(
      (field) => field.id === recordField.fieldMetadataItemId,
    );

    return (
      !isDefined(fieldMetadataItem) ||
      SCOPE_LIST_DRAWN_FIELD_TYPES.includes(fieldMetadataItem.type)
    );
  });

  if (!(choice ?? isScopeListOn)) {
    return false;
  }

  if (!isDefined(recordIndexViewType)) {
    return undefined;
  }

  return (
    recordIndexViewType === ViewType.TABLE &&
    isDefined(scopeListFilters) &&
    !hasRecordGroups &&
    currentRecordSorts.length <= 1 &&
    !isDefined(currentRecordSorts[0]?.subFieldName) &&
    visibleRecordFields.length > 0 &&
    drawsEveryColumn
  );
};

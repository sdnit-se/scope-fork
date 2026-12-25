import { renderHook } from '@testing-library/react';
import { act } from 'react';

import { useAnyFieldFilterRelatedRecordFilters } from '@/object-record/record-filter/hooks/useAnyFieldFilterRelatedRecordFilters';
import { anyFieldFilterRelatedRecordFiltersComponentState } from '@/object-record/record-filter/states/anyFieldFilterRelatedRecordFiltersComponentState';
import { anyFieldFilterValueComponentState } from '@/object-record/record-filter/states/anyFieldFilterValueComponentState';
import { RecordFiltersComponentInstanceContext } from '@/object-record/record-filter/states/context/RecordFiltersComponentInstanceContext';
import { useSetAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useSetAtomComponentState';
import { getJestMetadataAndApolloMocksWrapper } from '~/testing/jest/getJestMetadataAndApolloMocksWrapper';

const BaseWrapper = getJestMetadataAndApolloMocksWrapper({
  apolloMocks: [],
});

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <BaseWrapper>
    <RecordFiltersComponentInstanceContext.Provider
      value={{ instanceId: 'list' }}
    >
      {children}
    </RecordFiltersComponentInstanceContext.Provider>
  </BaseWrapper>
);

const GRANIT_COMPANIES_FILTER = { companyId: { in: ['granit-id'] } };

describe('useAnyFieldFilterRelatedRecordFilters', () => {
  it('only returns matches found for the current search value', () => {
    const { result } = renderHook(
      () => ({
        relatedRecordFilters: useAnyFieldFilterRelatedRecordFilters(),
        setAnyFieldFilterValue: useSetAtomComponentState(
          anyFieldFilterValueComponentState,
        ),
        setRelatedRecordFilters: useSetAtomComponentState(
          anyFieldFilterRelatedRecordFiltersComponentState,
        ),
      }),
      { wrapper: Wrapper },
    );

    act(() => {
      result.current.setAnyFieldFilterValue('Granit');
      result.current.setRelatedRecordFilters({
        company: { filterValue: 'Granit', filter: GRANIT_COMPANIES_FILTER },
      });
    });

    expect(result.current.relatedRecordFilters).toEqual([
      GRANIT_COMPANIES_FILTER,
    ]);

    act(() => {
      result.current.setAnyFieldFilterValue('Gabriel');
    });

    expect(result.current.relatedRecordFilters).toEqual([]);
  });
});

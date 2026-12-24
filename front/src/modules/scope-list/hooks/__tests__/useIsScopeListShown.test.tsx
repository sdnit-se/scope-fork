import { renderHook } from '@testing-library/react';
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

import { hasRecordGroupsComponentSelector } from '@/object-record/record-group/states/selectors/hasRecordGroupsComponentSelector';
import { currentRecordSortsComponentState } from '@/object-record/record-sort/states/currentRecordSortsComponentState';
import { useIsScopeListShown } from '@/scope-list/hooks/useIsScopeListShown';
import { useAtomComponentSelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentSelectorValue';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { ViewType } from '@/views/types/ViewType';

jest.mock('@/object-record/record-index/contexts/RecordIndexContext', () => ({
  useRecordIndexContextOrThrow: () => ({
    objectMetadataItem: { fields: [{ id: 'name', type: 'TEXT' }] },
    recordIndexId: 'index',
  }),
}));
jest.mock('@/scope-list/hooks/useScopeListFilters', () => ({
  useScopeListFilters: () => [],
}));
jest.mock('@/ui/utilities/state/jotai/hooks/useAtomComponentSelectorValue');
jest.mock('@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue');

const wrapper = ({ children }: { children: ReactNode }) => (
  <MemoryRouter initialEntries={['/objects/companies?list=scope']}>
    {children}
  </MemoryRouter>
);

describe('useIsScopeListShown', () => {
  const mockView = (
    viewType: ViewType | undefined,
    visibleFields = [{ fieldMetadataItemId: 'name' }],
  ) => {
    jest
      .mocked(useAtomComponentSelectorValue)
      .mockImplementation((selector) =>
        selector === hasRecordGroupsComponentSelector ? false : visibleFields,
      );
    jest
      .mocked(useAtomComponentStateValue)
      .mockImplementation((state) =>
        state === currentRecordSortsComponentState ? [] : viewType,
      );
  };

  it.each<[ViewType | undefined, boolean | undefined]>([
    [undefined, undefined],
    [ViewType.TABLE, true],
    [ViewType.CALENDAR, false],
    [ViewType.LIST, false],
    [ViewType.KANBAN, false],
  ])(
    'without a browser choice, a %s view is drawn by the list: %s',
    (viewType, isShown) => {
      mockView(viewType);

      const { result } = renderHook(() => useIsScopeListShown(), {
        wrapper: MemoryRouter,
      });

      expect(result.current).toBe(isShown);
    },
  );

  it('keeps the table when no columns are visible', () => {
    mockView(ViewType.TABLE, []);

    const { result } = renderHook(() => useIsScopeListShown(), {
      wrapper: MemoryRouter,
    });

    expect(result.current).toBe(false);
  });

  it('leaves a later choice in another tab alone when the list redraws', () => {
    mockView(ViewType.TABLE);

    const { rerender, unmount } = renderHook(() => useIsScopeListShown(), {
      wrapper,
    });
    expect(localStorage.getItem('twenty-scope-list')).toBe('on');
    localStorage.setItem('twenty-scope-list', 'table');
    rerender();
    expect(localStorage.getItem('twenty-scope-list')).toBe('table');
    unmount();
    localStorage.removeItem('twenty-scope-list');
  });
});

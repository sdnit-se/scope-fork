import { renderHook } from '@testing-library/react';
import { Key } from 'ts-key-enum';

import { useRecordTableRowFocusHotkeys } from '@/object-record/record-table/hooks/useRecordTableRowFocusHotkeys';

const mockMoveFocusedRow = jest.fn();
const mockUseHotkeysOnFocusedElement = jest.fn();

jest.mock('@/object-record/record-table/contexts/RecordTableContext', () => ({
  useRecordTableContextOrThrow: () => ({
    recordTableId: 'record-table-id',
  }),
}));

jest.mock(
  '@/object-record/record-table/hooks/useRecordTableMoveFocusedRow',
  () => ({
    useRecordTableMoveFocusedRow: () => ({
      moveFocusedRow: mockMoveFocusedRow,
    }),
  }),
);

jest.mock('@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement', () => ({
  useHotkeysOnFocusedElement: (params: unknown) =>
    mockUseHotkeysOnFocusedElement(params),
}));

describe('useRecordTableRowFocusHotkeys', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('registers arrow and shift+enter row navigation without j or k shortcuts', () => {
    renderHook(() =>
      useRecordTableRowFocusHotkeys({ focusId: 'table-focus-id' }),
    );

    expect(mockUseHotkeysOnFocusedElement).toHaveBeenCalledTimes(2);

    const registeredKeys = mockUseHotkeysOnFocusedElement.mock.calls.flatMap(
      ([call]) => call.keys,
    );

    expect(registeredKeys).toEqual([
      Key.ArrowUp,
      `${Key.Shift}+${Key.Enter}`,
      Key.ArrowDown,
    ]);
    expect(registeredKeys).not.toContain('j');
    expect(registeredKeys).not.toContain('k');

    mockUseHotkeysOnFocusedElement.mock.calls[0][0].callback();
    mockUseHotkeysOnFocusedElement.mock.calls[1][0].callback();

    expect(mockMoveFocusedRow).toHaveBeenNthCalledWith(1, 'up');
    expect(mockMoveFocusedRow).toHaveBeenNthCalledWith(2, 'down');
  });
});

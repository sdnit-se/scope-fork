import { act, renderHook } from '@testing-library/react';
import { getDefaultStore } from 'jotai';

import { useToggleRecordFieldSum } from '@/object-record/record-field/hooks/useToggleRecordFieldSum';
import { type RecordField } from '@/object-record/record-field/types/RecordField';
import { AggregateOperations } from '@/object-record/record-table/constants/AggregateOperations';
import { viewFieldAggregateOperationState } from '@/object-record/record-table/record-table-footer/states/viewFieldAggregateOperationState';

const upsertRecordField = jest.fn();
const saveViewFields = jest.fn();

jest.mock('@/object-record/record-field/hooks/useUpsertRecordField', () => ({
  useUpsertRecordField: () => ({ upsertRecordField }),
}));
jest.mock('@/views/hooks/useSaveCurrentViewFields', () => ({
  useSaveCurrentViewFields: () => ({ saveViewFields }),
}));

const amount: RecordField = {
  id: 'view-field',
  fieldMetadataItemId: 'amount',
  isVisible: true,
  position: 2,
  size: 150,
};

const toggle = async (recordField: RecordField) => {
  const { result } = renderHook(() => useToggleRecordFieldSum('index'));

  await act(() => result.current.toggleRecordFieldSum(recordField));
};

describe('useToggleRecordFieldSum', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ['no function', undefined, AggregateOperations.SUM],
    ['a sum', AggregateOperations.SUM, null],
    [
      'another function, which the sum replaces',
      AggregateOperations.AVG,
      AggregateOperations.SUM,
    ],
  ])(
    'on a column with %s, saves the view field with the operation the table footer reads',
    async (_case, aggregateOperation, expected) => {
      await toggle({ ...amount, aggregateOperation });

      expect(upsertRecordField).toHaveBeenCalledWith({
        ...amount,
        aggregateOperation: expected,
      });
      expect(saveViewFields).toHaveBeenCalledWith([
        expect.objectContaining({
          id: 'view-field',
          fieldMetadataId: 'amount',
          aggregateOperation: expected,
        }),
      ]);
      expect(
        getDefaultStore().get(
          viewFieldAggregateOperationState.atomFamily({
            viewFieldId: 'view-field',
          }),
        ),
      ).toBe(expected);
    },
  );

  it('reports a save in flight, so the switch cannot be flipped back before the first save ends', async () => {
    let finishSave = () => {};
    saveViewFields.mockReturnValueOnce(
      new Promise<void>((resolve) => (finishSave = resolve)),
    );
    const { result } = renderHook(() => useToggleRecordFieldSum('index'));

    let toggled: Promise<void> = Promise.resolve();
    act(() => {
      toggled = result.current.toggleRecordFieldSum(amount);
    });
    expect(result.current.isSaving).toBe(true);

    await act(async () => {
      finishSave();
      await toggled;
    });
    expect(result.current.isSaving).toBe(false);
  });
});

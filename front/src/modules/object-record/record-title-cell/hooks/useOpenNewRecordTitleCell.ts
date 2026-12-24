import { useCallback } from 'react';

import { useRecordTitleCell } from '@/object-record/record-title-cell/hooks/useRecordTitleCell';
import { RecordTitleCellContainerType } from '@/object-record/record-title-cell/types/RecordTitleCellContainerType';
import { getRecordFieldInputInstanceId } from '@/object-record/utils/getRecordFieldInputId';

/** Lets somebody write what a new record is called, as soon as it is shown. */
export const useOpenNewRecordTitleCell = () => {
  const { openRecordTitleCell } = useRecordTitleCell();

  const openNewRecordTitleCell = useCallback(
    ({ recordId, fieldName }: { recordId: string; fieldName: string }) =>
      openRecordTitleCell(
        getRecordFieldInputInstanceId({
          recordId,
          fieldName,
          prefix: RecordTitleCellContainerType.PageHeader,
        }),
      ),
    [openRecordTitleCell],
  );

  return { openNewRecordTitleCell };
};

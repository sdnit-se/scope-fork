import { RecordTableDraggableTr } from '@/object-record/record-table/record-table-row/components/RecordTableDraggableTr';
import { RecordTableRowCells } from '@/object-record/record-table/record-table-row/components/RecordTableRowCells';
import { RecordTableStaticTr } from '@/object-record/record-table/record-table-row/components/RecordTableStaticTr';
import { isRecordTableDragColumnHiddenComponentState } from '@/object-record/record-table/states/isRecordTableDragColumnHiddenComponentState';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';

type RecordTableRowSlotRecordContentProps = {
  recordId: string;
};

export const RecordTableRowSlotRecordContent = ({
  recordId,
}: RecordTableRowSlotRecordContentProps) => {
  const isRecordTableDragColumnHidden = useAtomComponentStateValue(
    isRecordTableDragColumnHiddenComponentState,
  );

  if (isRecordTableDragColumnHidden) {
    return (
      <RecordTableStaticTr recordId={recordId}>
        <RecordTableRowCells />
      </RecordTableStaticTr>
    );
  }

  return (
    <RecordTableDraggableTr recordId={recordId}>
      <RecordTableRowCells />
    </RecordTableDraggableTr>
  );
};

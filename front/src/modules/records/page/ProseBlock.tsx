import { type CoreObjectNameSingular } from 'twenty-shared/types';

import { ActivityRichTextEditor } from '@/activities/components/ActivityRichTextEditor';
import { Cell } from '@/records/Cell';
import { fieldOf } from '@/records/kinds';
import { type BlockProps } from '~/areas/area';

/** The text of a note or a task, open for writing. */
const ProseBlock = ({ kind, row, block }: BlockProps) => {
  const field = fieldOf(kind, String(block.field));

  return kind.name === 'note' || kind.name === 'task' ? (
    <ActivityRichTextEditor
      key={row.id}
      activityId={row.id}
      activityObjectNameSingular={
        kind.name as CoreObjectNameSingular.Note | CoreObjectNameSingular.Task
      }
    />
  ) : (
    field && (
      <Cell
        key={row.id}
        kind={kind}
        field={field}
        row={row}
        place={block.id}
        lines={100}
      />
    )
  );
};

export default ProseBlock;

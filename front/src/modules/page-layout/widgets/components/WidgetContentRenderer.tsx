import { type PageLayoutWidget } from '@/page-layout/types/PageLayoutWidget';
import { EmailThreadWidget } from '@/page-layout/widgets/email-thread/components/EmailThreadWidget';
import { EmailWidget } from '@/page-layout/widgets/emails/components/EmailWidget';
import { FieldRichTextWidgetRenderer } from '@/page-layout/widgets/field-rich-text/components/FieldRichTextWidgetRenderer';
import { FieldWidget } from '@/page-layout/widgets/field/components/FieldWidget';
import { FieldsWidget } from '@/page-layout/widgets/fields/components/FieldsWidget';
import { FileWidget } from '@/page-layout/widgets/files/components/FileWidget';
import { NoteWidget } from '@/page-layout/widgets/notes/components/NoteWidget';
import { TaskWidget } from '@/page-layout/widgets/tasks/components/TaskWidget';
import { TimelineWidget } from '@/page-layout/widgets/timeline/components/TimelineWidget';
import { RecordTableWidgetRenderer } from '@/page-layout/widgets/record-table/components/RecordTableWidgetRenderer';
import { WidgetSkeletonLoader } from '@/page-layout/widgets/components/WidgetSkeletonLoader';
import { Suspense } from 'react';
import { areas } from '~/areas/all';
import { type Area } from '~/areas/area';
import { WidgetType } from '~/generated-metadata/graphql';

const AREA_BLOCKS: NonNullable<Area['blocks']> = Object.assign(
  {},
  ...areas.map(({ blocks }) => blocks),
);

type WidgetContentRendererProps = {
  widget: PageLayoutWidget;
};

export const WidgetContentRenderer = ({
  widget,
}: WidgetContentRendererProps) => {
  const AreaBlock = AREA_BLOCKS[widget.type];

  if (AreaBlock !== undefined) {
    return (
      <Suspense fallback={<WidgetSkeletonLoader />}>
        <AreaBlock widget={widget} />
      </Suspense>
    );
  }

  switch (widget.type) {
    case WidgetType.FIELD:
      return <FieldWidget widget={widget} />;

    case WidgetType.FIELDS:
      return <FieldsWidget widget={widget} />;

    case WidgetType.TIMELINE:
      return <TimelineWidget widget={widget} />;

    case WidgetType.TASKS:
      return <TaskWidget widget={widget} />;

    case WidgetType.NOTES:
      return <NoteWidget widget={widget} />;

    case WidgetType.FIELD_RICH_TEXT:
      return <FieldRichTextWidgetRenderer widget={widget} />;

    case WidgetType.FILES:
      return <FileWidget widget={widget} />;

    case WidgetType.EMAILS:
      return <EmailWidget widget={widget} />;

    case WidgetType.RECORD_TABLE:
      return <RecordTableWidgetRenderer widget={widget} />;

    case WidgetType.EMAIL_THREAD:
      return <EmailThreadWidget widget={widget} />;

    default:
      return null;
  }
};

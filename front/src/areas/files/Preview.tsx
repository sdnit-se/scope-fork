import { lazy, Suspense } from 'react';
import { useFind } from 'scope';

import { Waiting } from '@/records/page/Waiting';
import { type BlockProps } from '~/areas/area';

const DocumentViewer = lazy(() =>
  import('@/file/components/DocumentViewer').then(({ DocumentViewer }) => ({
    default: DocumentViewer,
  })),
);

/** What is in a file, on the file's own page. */
export default function Preview({ row }: BlockProps) {
  const [file] =
    useFind('file', {
      fields: ['name', 'type', 'made_at'],
      where: { field: 'id', is: row.id },
    }) ?? [];

  return (
    <Suspense fallback={<Waiting />}>
      {file ? <DocumentViewer file={file} /> : <Waiting />}
    </Suspense>
  );
}

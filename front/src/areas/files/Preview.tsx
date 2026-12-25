import { lazy, Suspense } from 'react';

import { type KeptFile } from '@/file/files';
import { Waiting } from '@/records/page/Waiting';
import { type BlockProps } from '~/areas/area';

const DocumentViewer = lazy(() =>
  import('@/file/components/DocumentViewer').then(({ DocumentViewer }) => ({
    default: DocumentViewer,
  })),
);

/** What is in a file, on the file's own page. The page has read the file, also one that lies in the trash. */
export default function Preview({ row }: BlockProps) {
  return (
    <Suspense fallback={<Waiting />}>
      <DocumentViewer file={row as typeof row & KeptFile} />
    </Suspense>
  );
}

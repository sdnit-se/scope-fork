import { styled } from '@linaria/react';
import { Trans, useLingui } from '@lingui/react/macro';
import { useRef, useState } from 'react';
import { IconPlus } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';

import { ActivityList } from '@/activities/components/ActivityList';
import { SkeletonLoader } from '@/activities/components/SkeletonLoader';
import { DropZone } from '@/activities/files/components/DropZone';
import { FilePicker } from '@/activities/files/components/FilePicker';
import { FileRow } from '@/activities/files/components/FileRow';
import { useAddFiles } from '@/activities/files/hooks/useAddFiles';
import { type KeptFile, useFiles } from '@/file/files';
import { WidgetHeaderCountEffect } from '@/page-layout/widgets/components/WidgetHeaderCountEffect';
import { FilePreviewDialog } from '@/ui/field/display/components/FilePreviewDialog';
import { AnimatedPlaceholder } from '@/ui/feedback/empty-state/components/AnimatedPlaceholder/AnimatedPlaceholder';
import { EmptyState } from '@/ui/feedback/empty-state/components/EmptyState';
import { useTargetRecord } from '@/ui/layout/contexts/useTargetRecord';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';

const StyledContainer = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  height: 100%;
  overflow: auto;
`;

const PREVIEW = 'preview-modal';

/** The files on a record. They are added by dropping them here or with the button, and a click shows one. */
export const FilesCard = () => {
  const { t } = useLingui();
  const record = useTargetRecord();
  const files = useFiles(record.id);
  const { canAddFiles, addFiles } = useAddFiles(record);
  const { openDialog, closeDialog } = useDialog();
  const [dragged, setDragged] = useState(false);
  const [shown, setShown] = useState<KeptFile>();
  const picker = useRef<HTMLInputElement>(null);

  const show = (file: KeptFile) => {
    setShown(file);
    openDialog(PREVIEW);
  };

  const close = () => {
    closeDialog(PREVIEW);
    setShown(undefined);
  };

  if (files === undefined) return <SkeletonLoader />;

  return (
    <StyledContainer onDragEnter={() => canAddFiles && setDragged(true)}>
      <WidgetHeaderCountEffect count={files.length} />
      {dragged ? (
        <DropZone
          setIsDraggingFile={setDragged}
          onUploadFiles={(some) => void addFiles(some)}
        />
      ) : files.length > 0 ? (
        <ActivityList>
          {files.map((file, index) => (
            <FileRow
              key={file.id}
              file={file}
              canChange={canAddFiles}
              divider={index < files.length - 1}
              onShow={() => show(file)}
            />
          ))}
        </ActivityList>
      ) : (
        <EmptyState.Root>
          <AnimatedPlaceholder type="noFile" />
          <EmptyState.Content>
            <EmptyState.Title>
              <Trans>No Files</Trans>
            </EmptyState.Title>
            <EmptyState.Description>
              <Trans>There are no associated files with this record.</Trans>
            </EmptyState.Description>
          </EmptyState.Content>
          {canAddFiles && (
            <>
              <FilePicker ref={picker} onPick={(some) => void addFiles(some)} />
              <Button
                startIcon={<IconPlus />}
                onClick={() => picker.current?.click()}
                variant="outline"
              >{t`Add file`}</Button>
            </>
          )}
        </EmptyState.Root>
      )}
      {shown && (
        <FilePreviewDialog dialogId={PREVIEW} file={shown} onClose={close} />
      )}
    </StyledContainer>
  );
};

import { styled } from '@linaria/react';
import { Trans, useLingui } from '@lingui/react/macro';
import { useRef, useState } from 'react';
import { IconPlus } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { Card } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';

import { FilePicker } from '@/file/components/FilePicker';
import { type KeptFile, useFiles } from '@/file/files';
import { WidgetSkeletonLoader } from '@/page-layout/widgets/components/WidgetSkeletonLoader';
import { FilePreviewDialog } from '@/ui/field/display/components/FilePreviewDialog';
import { AnimatedPlaceholder } from '@/ui/feedback/empty-state/components/AnimatedPlaceholder/AnimatedPlaceholder';
import { EmptyState } from '@/ui/feedback/empty-state/components/EmptyState';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { type BlockProps } from '~/areas/area';
import { DropZone } from '~/areas/files/DropZone';
import { FileRow } from '~/areas/files/FileRow';
import { useAddFiles } from '~/areas/files/useAddFiles';

const StyledContainer = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  height: 100%;
  overflow: auto;
`;

const StyledFoot = styled.div`
  padding: ${themeCssVariables.spacing[3]} ${themeCssVariables.spacing[6]};
`;

const PREVIEW = 'preview-modal';

/** The files on a record. They are added by dropping them here or with the button, and a click shows one. */
const Files = ({ kind, row }: BlockProps) => {
  const { t } = useLingui();
  const files = useFiles(row.id);
  const addFiles = useAddFiles(row.id);
  const canAddFiles = kind.may.includes('change') && !row.trashed_at;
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

  if (files === undefined) return <WidgetSkeletonLoader />;

  const add = canAddFiles && (
    <Button
      startIcon={<IconPlus />}
      onClick={() => picker.current?.click()}
      variant="outline"
    >{t`Add file`}</Button>
  );

  return (
    <StyledContainer onDragEnter={() => canAddFiles && setDragged(true)}>
      <FilePicker ref={picker} onPick={(some) => void addFiles(some)} />
      {dragged ? (
        <DropZone
          setIsDraggingFile={setDragged}
          onUploadFiles={(some) => void addFiles(some)}
        />
      ) : files.length > 0 ? (
        <>
          <Card.Root>
            {files.map((file, index) => (
              <FileRow
                key={file.id}
                file={file}
                canChange={canAddFiles}
                divider={index < files.length - 1}
                onShow={() => show(file)}
              />
            ))}
          </Card.Root>
          <StyledFoot>{add}</StyledFoot>
        </>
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
          {add}
        </EmptyState.Root>
      )}
      {shown && (
        <FilePreviewDialog dialogId={PREVIEW} file={shown} onClose={close} />
      )}
    </StyledContainer>
  );
};

export default Files;

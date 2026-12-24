import { DialogInstance } from '@/ui/layout/dialog/components/DialogInstance';
import { ScrollWrapper } from '@/ui/utilities/scroll/components/ScrollWrapper';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { lazy, Suspense } from 'react';
import { IconButton } from 'twenty-ui/components/input';
import { IconDownload, IconX } from 'twenty-ui/icon';
import { Dialog } from 'twenty-ui/primitives/surfaces';

import { fileAddress, type KeptFile } from '@/file/files';

const DocumentViewer = lazy(() =>
  import('@/file/components/DocumentViewer').then((module) => ({
    default: module.DocumentViewer,
  })),
);

const StyledPreviewLayout = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--t-spacing-2);
  min-height: 0;
  padding: var(--t-spacing-2);
`;

const StyledHeader = styled.div`
  align-items: center;
  display: flex;
  flex-shrink: 0;
  gap: var(--t-spacing-2);
  justify-content: space-between;
  min-height: var(--t-spacing-10);
`;

const StyledTitle = styled.h2`
  min-width: 0;
  overflow: hidden;
  text-align: start;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const StyledActions = styled.div`
  display: flex;
  flex-shrink: 0;
  gap: var(--t-spacing-1);
`;

const StyledPreviewContent = styled.div`
  display: flex;
  flex: 1 1 0%;
  flex-direction: column;
`;

const StyledLoading = styled.div`
  align-items: center;
  color: var(--t-font-color-tertiary);
  display: flex;
  height: calc(80vh / var(--t-zoom, 1));
  justify-content: center;
`;

type FilePreviewDialogProps = {
  dialogId: string;
  file: KeptFile;
  onClose: () => void;
};

export const FilePreviewDialog = ({
  dialogId,
  file,
  onClose,
}: FilePreviewDialogProps) => {
  const { t } = useLingui();

  return (
    <DialogInstance
      dialogId={dialogId}
      dismissible
      onClose={onClose}
      renderInDocumentBody
    >
      {({ onKeyDown }) => (
        <Dialog.Popup onKeyDown={onKeyDown} size="lg">
          <StyledPreviewLayout>
            <StyledHeader>
              <Dialog.Title size="md" render={<StyledTitle />}>
                {file.name}
              </Dialog.Title>
              <StyledActions>
                <IconButton
                  aria-label={t`Download file`}
                  onClick={() =>
                    window.location.assign(fileAddress(file.id, true))
                  }
                  size="sm"
                >
                  <IconDownload />
                </IconButton>
                <IconButton
                  aria-label={t`Close preview`}
                  onClick={onClose}
                  size="sm"
                >
                  <IconX />
                </IconButton>
              </StyledActions>
            </StyledHeader>
            <ScrollWrapper componentInstanceId={`preview-modal-${file.id}`}>
              <StyledPreviewContent>
                <Suspense
                  fallback={
                    <StyledLoading>{t`Loading document viewer...`}</StyledLoading>
                  }
                >
                  <DocumentViewer file={file} />
                </Suspense>
              </StyledPreviewContent>
            </ScrollWrapper>
          </StyledPreviewLayout>
        </Dialog.Popup>
      )}
    </DialogInstance>
  );
};

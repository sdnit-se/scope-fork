import { t } from '@lingui/core/macro';
import { useRef } from 'react';
import { IconPaperclip } from 'twenty-ui/icon';

import { FilePicker } from '@/activities/files/components/FilePicker';
import { useAddFiles } from '@/activities/files/hooks/useAddFiles';
import { type ActivityTargetableObject } from '@/activities/types/ActivityTargetableEntity';
import { type RelatedRecordActionBinding } from '@/activities/types/RelatedRecordAction';

type UseAttachFileRelatedRecordActionParams = {
  targetRecord: ActivityTargetableObject;
  onUploadComplete?: () => void;
};

export const useAttachFileRelatedRecordAction = ({
  targetRecord,
  onUploadComplete,
}: UseAttachFileRelatedRecordActionParams): RelatedRecordActionBinding => {
  const { canAddFiles, addFiles } = useAddFiles(targetRecord);
  const picker = useRef<HTMLInputElement>(null);

  return {
    action: {
      id: 'attach-file',
      label: t`Attach file`,
      Icon: IconPaperclip,
      isVisible: canAddFiles,
      disabled: false,
      execute: () => picker.current?.click(),
    },
    supportElement: (
      <FilePicker
        ref={picker}
        onPick={(files) => void addFiles(files).then(onUploadComplete)}
      />
    ),
  };
};

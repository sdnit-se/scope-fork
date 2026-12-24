import { t } from '@lingui/core/macro';
import { useRef } from 'react';
import { IconPaperclip } from 'twenty-ui/icon';

import { type ActivityTargetableObject } from '@/activities/types/ActivityTargetableEntity';
import { type RelatedRecordActionBinding } from '@/activities/types/RelatedRecordAction';
import { FilePicker } from '@/file/components/FilePicker';
import { useCanUpdateObjectRecords } from '@/object-record/hooks/useCanUpdateObjectRecords';
import { useAddFiles } from '~/areas/files/useAddFiles';

type UseAttachFileRelatedRecordActionParams = {
  targetRecord: ActivityTargetableObject;
  onUploadComplete?: () => void;
};

export const useAttachFileRelatedRecordAction = ({
  targetRecord,
  onUploadComplete,
}: UseAttachFileRelatedRecordActionParams): RelatedRecordActionBinding => {
  const addFiles = useAddFiles(targetRecord.id);
  const { canUpdateObjectRecords } = useCanUpdateObjectRecords(
    targetRecord.targetObjectNameSingular,
  );
  const picker = useRef<HTMLInputElement>(null);

  return {
    action: {
      id: 'attach-file',
      label: t`Attach file`,
      Icon: IconPaperclip,
      isVisible: canUpdateObjectRecords,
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

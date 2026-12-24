import { useLingui } from '@lingui/react/macro';
import { sentence } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';

import { type ActivityTargetableObject } from '@/activities/types/ActivityTargetableEntity';
import { sendFile } from '@/file/files';
import { useCanUpdateObjectRecords } from '@/object-record/hooks/useCanUpdateObjectRecords';
import { word } from '~/areas/word';

/** Puts files on a record, one after the other. One that cannot be sent is named, and the others go on. */
export const useAddFiles = (record: ActivityTargetableObject) => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const { canUpdateObjectRecords } = useCanUpdateObjectRecords(
    record.targetObjectNameSingular,
  );

  const addFiles = async (files: File[]) => {
    for (const file of files)
      await sendFile(file, record.id).catch((e) =>
        enqueueToast({
          status: 'error',
          children: t`Failed to upload "${file.name}"`,
          description: word(sentence(e)),
        }),
      );
  };

  return { canAddFiles: canUpdateObjectRecords, addFiles };
};

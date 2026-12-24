import { useLingui } from '@lingui/react/macro';
import { type Id, sentence } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';

import { sendFile } from '@/file/files';
import { word } from '~/areas/word';

/** Puts files on a record, one after the other. One that cannot be sent is named, and the others go on. */
export const useAddFiles = (on: Id) => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();

  return async (files: File[]) => {
    for (const file of files)
      await sendFile(file, on).catch((e) =>
        enqueueToast({
          status: 'error',
          children: t`Failed to upload "${file.name}"`,
          description: word(sentence(e)),
        }),
      );
  };
};

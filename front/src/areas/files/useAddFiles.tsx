import { useLingui } from '@lingui/react/macro';
import { type Id, sentence } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';

import { sendFile } from '@/file/files';
import { word } from '~/areas/word';

/** Puts files on a record, one after the other. One that cannot be sent is named, and the others go on. */
export const useAddFiles = (on: Id) => {
  const { t } = useLingui();
  const { enqueueToast, closeToast } = useToast();

  return async (files: File[]) => {
    for (const file of files) {
      // A large one takes minutes on a slow line, and nothing else shows that it is coming.
      const said = enqueueToast({
        status: 'info',
        duration: 0,
        children: t`Sending "${file.name}"…`,
      });
      await sendFile(file, on).catch((e) =>
        enqueueToast({
          status: 'error',
          // It has to be chosen again, so whoever looked away hears of it.
          duration: 0,
          children: t`Failed to upload "${file.name}"`,
          description: word(sentence(e)),
        }),
      );
      closeToast(said);
    }
  };
};

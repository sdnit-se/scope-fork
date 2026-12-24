import { useLingui } from '@lingui/react/macro';
import { useRef, useState } from 'react';
import { type Id, sentence } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';

import { dropPicture, setPicture } from '@/file/pictures';
import { SettingsImageInput } from '@/settings/components/SettingsImageInput';
import { word } from '~/areas/word';

type PictureInputProps = {
  /** The record that the picture is of, or the setting that holds the company's logo. */
  of: Id | undefined;
  /** What it has now. */
  picture: string | null | undefined;
  disabled?: boolean;
};

/** Gives somebody or something a picture, or takes it away. */
export const PictureInput = ({ of, picture, disabled }: PictureInputProps) => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [sorry, setSorry] = useState<string>();
  const sending = useRef<AbortController>(null);

  const during = async (work: () => Promise<unknown>, failed: string) => {
    setBusy(true);
    setSorry(undefined);
    await work().catch((e) => {
      if (sending.current?.signal.aborted) return;
      setSorry(failed);
      enqueueToast({ status: 'error', children: word(sentence(e)) });
    });
    setBusy(false);
    sending.current = null;
  };

  return (
    <SettingsImageInput
      picture={picture}
      onFileSelect={(file) => {
        if (!of) return;
        const abort = (sending.current = new AbortController());
        void during(
          () => setPicture(of, file, abort.signal),
          t`An error occurred while uploading the picture.`,
        );
      }}
      onRemove={() =>
        of &&
        void during(
          () => dropPicture(of),
          t`An error occurred while removing the picture.`,
        )
      }
      onAbort={busy ? () => sending.current?.abort() : undefined}
      isUploading={busy}
      errorMessage={sorry}
      disabled={disabled || !of}
    />
  );
};

import { styled } from '@linaria/react';
import { type Ref } from 'react';

const StyledInput = styled.input`
  display: none;
`;

type FilePickerProps = {
  ref: Ref<HTMLInputElement>;
  onPick: (files: File[]) => void;
  /** Only one, and a picture. */
  isPicture?: boolean;
};

/** What a button presses to have somebody choose files. */
export const FilePicker = ({
  ref,
  onPick,
  isPicture = false,
}: FilePickerProps) => (
  <StyledInput
    ref={ref}
    type="file"
    multiple={!isPicture}
    accept={isPicture ? 'image/png,image/jpeg,image/gif,image/webp' : undefined}
    onChange={({ target }) => {
      const files = [...(target.files ?? [])];
      // Or the same file could not be chosen twice.
      target.value = '';
      if (files.length > 0) onPick(files);
    }}
  />
);

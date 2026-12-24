import { styled } from '@linaria/react';
import { type Ref } from 'react';

const StyledInput = styled.input`
  display: none;
`;

type FilePickerProps = {
  ref: Ref<HTMLInputElement>;
  onPick: (files: File[]) => void;
};

/** What a button presses to have somebody choose files. */
export const FilePicker = ({ ref, onPick }: FilePickerProps) => (
  <StyledInput
    ref={ref}
    type="file"
    multiple
    onChange={({ target }) => {
      const files = [...(target.files ?? [])];
      // Or the same file could not be chosen twice.
      target.value = '';
      if (files.length > 0) onPick(files);
    }}
  />
);

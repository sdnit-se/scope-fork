import { type ComponentProps, useState } from 'react';

import { TextInput } from '@/ui/input/components/TextInput';
import { word } from '~/areas/word';

type TitleInputProps = Omit<
  ComponentProps<typeof TextInput>,
  'value' | 'onChange' | 'title'
> & {
  title: string | null | undefined;
  onTitle: (title: string) => void;
};

/**
 * The box for a title. One that came with the program is English and shows in the reader's language. What somebody types shows as they type it,
 * also where it is an English word on the way, such as "All" in "Allmänt".
 */
export const TitleInput = ({ title, onTitle, ...props }: TitleInputProps) => {
  const [typed, setTyped] = useState<string>();
  const kept = title ?? '';

  return (
    <TextInput
      {...props}
      value={kept === typed ? kept : word(kept)}
      onChange={(next) => {
        setTyped(next);
        onTitle(next);
      }}
    />
  );
};

import { isValidUuid } from 'twenty-shared/utils';
import { Avatar } from 'twenty-ui/primitives/data-display';

import { usePicture } from '@/file/pictures';

/** The picture of the record that `colorSeed` names, or the first letters of its name until it has one. */
export const Face = (props: Omit<Parameters<typeof Avatar>[0], 'src'>) => {
  const { colorSeed } = props;
  const src = usePicture(
    colorSeed && isValidUuid(colorSeed) ? colorSeed : undefined,
  );

  return <Avatar {...props} src={src} />;
};

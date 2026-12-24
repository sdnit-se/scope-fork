import { type IconComponent, IconPencil } from 'twenty-ui/icon';

import { wayOf } from '@/records/Contacts';
import { useFieldHere } from '@/records/useFieldHere';

/** A pencil for what a click leads away from, so that there is somewhere to click for changing it. */
export const useGetButtonIcon = (): IconComponent | undefined => {
  const { field } = useFieldHere();

  return field !== undefined &&
    (wayOf(field) !== undefined ||
      field.type === 'choices' ||
      field.type === 'any' ||
      field.type === 'links' ||
      (field.type === 'link' && field.links !== 'member'))
    ? IconPencil
    : undefined;
};

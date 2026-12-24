import { useFind } from 'scope';

import { PictureInput } from '@/file/components/PictureInput';

/** The logo that everybody sees, also on the page where one signs in. */
export const WorkspaceLogoUploader = () => {
  const setting = useFind('setting', {
    fields: ['value'],
    where: { field: 'name', is: 'logo' },
  })?.[0];

  return (
    <PictureInput
      of={setting?.id}
      picture={setting?.value ? `/logo?v=${setting.value}` : undefined}
    />
  );
};

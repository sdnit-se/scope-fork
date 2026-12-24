import { lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { type CommandMenuContextApi } from 'twenty-shared/types';
import { IconArrowMerge, IconTrash, IconUserCircle } from 'twenty-ui/icon';

import { type Area } from '~/areas/area';

/** The kinds that the server can find likely doubles of. */
const ALIKE = ['person', 'company'];

const mayMerge = ({
  objectMetadataItem,
  objectPermissions,
}: CommandMenuContextApi) =>
  ALIKE.includes(String(objectMetadataItem.nameSingular)) &&
  objectPermissions.canUpdateObjectRecords &&
  objectPermissions.canSoftDeleteObjectRecords;

export default {
  addresses: [
    { address: '/settings/trash', page: lazy(() => import('./Trash')) },
    { address: '/doubles/:kind', page: lazy(() => import('./Doubles')) },
    { address: '/all-about/:id', page: lazy(() => import('./AllAbout')) },
  ],
  settings: [
    {
      group: 'workspace',
      label: 'Trash',
      Icon: IconTrash,
      address: '/settings/trash',
    },
  ],
  buttons: [
    {
      name: 'many.doubles',
      label: 'Find doubles',
      Icon: IconArrowMerge,
      place: 'kind',
      when: (here) => String(here.pageType) === 'INDEX_PAGE' && mayMerge(here),
      usePress: () => {
        const navigate = useNavigate();

        return ({ objectMetadataItem }) =>
          navigate(`/doubles/${objectMetadataItem?.nameSingular}`);
      },
    },
    {
      name: 'many.all-about',
      label: 'Everything about this person',
      Icon: IconUserCircle,
      place: 'records',
      kind: 'person',
      when: ({ numberOfSelectedRecords }) => numberOfSelectedRecords === 1,
      usePress: () => {
        const navigate = useNavigate();

        return ({ selectedRecords: [person] }) =>
          navigate(`/all-about/${person.id}`);
      },
    },
  ],
} satisfies Area;

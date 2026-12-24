import { lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconBolt } from 'twenty-ui/icon';

import { type Area } from '~/areas/area';
import { PermissionFlagType } from '~/generated-metadata/graphql';

/** An invented area, which area.test.tsx puts among the real ones for as long as it runs. */
export default {
  addresses: [
    { address: '/ponds/:id', page: lazy(() => import('./Pond')) },
    { address: '/inbox', page: lazy(() => import('./Pond')) },
    {
      address: '/settings/ponds',
      page: lazy(() => import('./Pond')),
      may: PermissionFlagType.WORKSPACE,
      beside: true,
    },
  ],
  settings: [
    {
      group: 'workspace',
      label: 'Ponds',
      Icon: IconBolt,
      address: '/settings/ponds',
    },
  ],
  blocks: { 'pond.depth': lazy(() => import('./Depth')) },
  buttons: [
    {
      name: 'pond.fill',
      label: 'Fill the pond',
      Icon: IconBolt,
      place: 'records',
      kind: 'company',
      when: ({ numberOfSelectedRecords }) => numberOfSelectedRecords === 1,
      shown: true,
      usePress: () => {
        const navigate = useNavigate();

        return ({ selectedRecords }) =>
          navigate(`/ponds/${selectedRecords[0].id}`);
      },
    },
  ],
} satisfies Area;

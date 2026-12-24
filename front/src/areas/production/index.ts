import { lazy } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconServer,
} from 'twenty-ui/icon';

import { type Area } from '~/areas/area';
import { useTellWrong } from '~/areas/production/wrong';
import { PermissionFlagType } from '~/types/old';

export default {
  addresses: [
    {
      address: '/settings/operations',
      page: lazy(() => import('./Operations')),
      may: PermissionFlagType.SECURITY,
    },
    {
      address: '/settings/set-up',
      page: lazy(() => import('./SetUp')),
      may: PermissionFlagType.SECURITY,
    },
  ],
  settings: [
    {
      group: 'workspace',
      label: 'Set up',
      Icon: IconAdjustments,
      address: '/settings/set-up',
    },
    {
      group: 'workspace',
      label: 'Running Scope',
      Icon: IconServer,
      address: '/settings/operations',
    },
  ],
  buttons: [
    {
      name: 'production.wrong',
      label: 'Something is wrong',
      Icon: IconAlertTriangle,
      place: 'everywhere',
      usePress: useTellWrong,
    },
  ],
} satisfies Area;

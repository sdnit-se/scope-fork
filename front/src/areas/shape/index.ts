import { lazy } from 'react';

import { PermissionFlagType } from '~/generated-metadata/graphql';
import { type Area } from '~/areas/area';

const may = PermissionFlagType.DATA_MODEL;

export default {
  addresses: [
    {
      address: '/settings/objects',
      page: lazy(() => import('./Kinds')),
      may,
      beside: true,
      widens: true,
    },
    {
      address: '/settings/objects/new',
      page: lazy(() => import('./NewKind')),
      may,
      beside: true,
    },
    {
      address: '/settings/objects/:kinds',
      page: lazy(() => import('./KindPage')),
      may,
      beside: true,
    },
    {
      address: '/settings/objects/:kinds/new-field/select',
      page: lazy(() => import('./NewField')),
      may,
      beside: true,
    },
    {
      address: '/settings/objects/:kinds/new-field/configure',
      page: lazy(() => import('./FieldPage')),
      may,
      beside: true,
    },
    {
      address: '/settings/objects/:kinds/:field',
      page: lazy(() => import('./FieldPage')),
      may,
      beside: true,
    },
  ],
} satisfies Area;

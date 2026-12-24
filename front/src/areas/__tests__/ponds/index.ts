import { lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconBolt } from 'twenty-ui/icon';

import { type Area } from '~/areas/area';
import { PermissionFlagType } from '~/generated-metadata/graphql';

const page = lazy(() => import('./Pond'));
const usePress = () => () => undefined;

/** An invented area. It stands beside its test, so that no build takes it for a real one. */
export default {
  addresses: [
    { address: '/ponds/:id', page },
    { address: '/inbox', page },
    { address: '/objects/ponds', page },
    { address: '/page/ponds', page },
    { address: '/settings/general', page },
    {
      address: '/settings/ponds',
      page,
      may: PermissionFlagType.WORKSPACE,
      beside: 'Ponds',
    },
  ],
  settings: [
    {
      group: 'workspace',
      label: 'Ponds',
      Icon: IconBolt,
      address: '/settings/ponds',
    },
    {
      group: 'user',
      label: 'My pond',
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
      text: 'Fill',
      usePress: () => {
        const navigate = useNavigate();

        return ({ selectedRecords }) =>
          navigate(`/ponds/${selectedRecords[0].id}`);
      },
    },
    {
      name: 'pond.drain',
      label: 'Drain the pond',
      Icon: IconBolt,
      place: 'records',
      asks: () => ({
        title: 'Drain it?',
        text: 'The carps will not like it.',
        does: 'Drain',
      }),
      usePress: () => {
        const navigate = useNavigate();

        return () => navigate('/ponds/drained');
      },
    },
    {
      name: 'pond.dig',
      label: 'Dig a pond',
      Icon: IconBolt,
      place: 'kind',
      shown: true,
      usePress,
    },
    {
      name: 'pond.count',
      label: 'Count the ponds',
      Icon: IconBolt,
      place: 'everywhere',
      shown: true,
      usePress,
    },
  ],
} satisfies Area;

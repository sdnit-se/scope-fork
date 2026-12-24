import { useCallback } from 'react';

import { headlessCommandContextApisState } from '@/command-menu-item/engine-command/states/headlessCommandContextApisState';
import { buildHeadlessCommandContextApi } from '@/command-menu-item/engine-command/utils/buildHeadlessCommandContextApi';
import { useStore } from 'jotai';
import { isDefined } from 'twenty-shared/utils';
import { type Button } from '~/areas/area';
import {
  type EngineComponentKey,
  type CommandMenuItemPayload,
} from '~/generated-metadata/graphql';

type MountCommandParams = {
  engineCommandId: string;
  contextStoreInstanceId: string;
  engineComponentKey: EngineComponentKey;
  frontComponentId?: string;
  payload?: CommandMenuItemPayload | null;
  navigationTargetObjectMetadataId?: string | null;
  creationTargetObjectMetadataId?: string;
  isInSidePanel?: boolean;
  areaButton?: Button;
};

export const useMountCommand = () => {
  const store = useStore();

  const mountCommand = useCallback(
    async ({
      engineCommandId,
      contextStoreInstanceId,
      engineComponentKey,
      frontComponentId,
      payload,
      navigationTargetObjectMetadataId,
      creationTargetObjectMetadataId,
      isInSidePanel,
      areaButton,
    }: MountCommandParams) => {
      const headlessEngineCommandContextApi = {
        ...buildHeadlessCommandContextApi({
          store,
          contextStoreInstanceId,
          engineComponentKey,
          payload,
          navigationTargetObjectMetadataId,
          creationTargetObjectMetadataId,
          isInSidePanel,
        }),
        areaButton,
      };

      const commandState = isDefined(frontComponentId)
        ? { ...headlessEngineCommandContextApi, frontComponentId }
        : headlessEngineCommandContextApi;

      store.set(headlessCommandContextApisState.atom, (previousMap) => {
        const newMap = new Map(previousMap);

        newMap.set(engineCommandId, commandState);

        return newMap;
      });
    },
    [store],
  );

  return mountCommand;
};

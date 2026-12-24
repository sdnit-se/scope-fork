import { type FrontComponentStorageType } from '@/sdk';

import { createFrontComponentStorageBridge } from '@/polyfills/storage/utils/createFrontComponentStorageBridge';
import { type FrontComponentStorageBridge } from '@/polyfills/storage/types/FrontComponentStorageBridge';

export const frontComponentStorageBridges: Record<
  FrontComponentStorageType,
  FrontComponentStorageBridge
> = {
  localStorage: createFrontComponentStorageBridge({
    storageType: 'localStorage',
  }),
  sessionStorage: createFrontComponentStorageBridge({
    storageType: 'sessionStorage',
  }),
};

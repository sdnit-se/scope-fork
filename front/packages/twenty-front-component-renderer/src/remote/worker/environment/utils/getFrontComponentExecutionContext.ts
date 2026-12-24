import { type FrontComponentExecutionContext } from '@/sdk';

import { FRONT_COMPONENT_CONTEXT_KEY } from '@/sdk';

import { toGlobalScopeRecord } from '@/polyfills/utils/toGlobalScopeRecord';

export const getFrontComponentExecutionContext = ():
  | FrontComponentExecutionContext
  | undefined =>
  toGlobalScopeRecord(globalThis)[FRONT_COMPONENT_CONTEXT_KEY] as
    | FrontComponentExecutionContext
    | undefined;

import { v5 } from 'uuid';

import { TWENTY_STANDARD_APPLICATION_UNIVERSAL_IDENTIFIER } from '@/application/constants/TwentyStandardApplicationUniversalIdentifier';
import { PermissionFlagType } from './PermissionFlagType';

// A right's id follows from its name, but for one that was given its own.
export const SystemPermissionFlag = {
  ...Object.fromEntries(
    Object.values(PermissionFlagType).map((name) => [
      name,
      v5(name, TWENTY_STANDARD_APPLICATION_UNIVERSAL_IDENTIFIER),
    ]),
  ),
  CREATE_CALENDAR_EVENT_TOOL: '5b8c104e-24d3-4e89-986b-1d9208df6cf4',
} as Record<PermissionFlagType, string>;

import { fastDeepEqual } from 'twenty-shared/utils';

export const isDeeplyEqual = <T>(a: T, b: T, options?: { strict: boolean }) =>
  fastDeepEqual(a, b, !options?.strict);

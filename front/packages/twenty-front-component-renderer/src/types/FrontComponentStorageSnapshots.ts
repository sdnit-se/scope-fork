import { type FrontComponentStorageType } from '@/sdk';

export type FrontComponentStorageSnapshots = Record<
  FrontComponentStorageType,
  Record<string, string>
>;

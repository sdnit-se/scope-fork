import type { Atom } from 'jotai';
import { type Button } from '~/areas/area';
import { type ContextStoreTargetedRecordsRule } from '@/context-store/states/contextStoreTargetedRecordsRuleComponentState';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import {
  type Nullable,
  type RecordGqlOperationFilter,
} from 'twenty-shared/types';
import {
  type EngineComponentKey,
  type CommandMenuItemPayload,
} from '~/generated-metadata/graphql';

export type HeadlessEngineCommandContextApi = {
  engineComponentKey: EngineComponentKey;
  contextStoreInstanceId: string;
  objectMetadataItem: Nullable<EnrichedObjectMetadataItem>;
  currentViewId: Nullable<string>;
  recordIndexId: Nullable<string>;
  hasAnySoftDeleteFilterOnView?: boolean;
  isRecordTargetCurrent?: Atom<boolean>;
  targetedRecordsRule: ContextStoreTargetedRecordsRule;
  selectedRecords: ObjectRecord[];
  graphqlFilter: Nullable<RecordGqlOperationFilter>;
  payload: Nullable<CommandMenuItemPayload>;
  navigationTargetObjectMetadataId: Nullable<string>;
  creationTargetObjectMetadataId?: string;
  isInSidePanel?: boolean;
  areaButton?: Button;
};

export type HeadlessFrontComponentCommandContextApi =
  HeadlessEngineCommandContextApi & {
    frontComponentId: string;
  };

export type HeadlessCommandContextApi =
  | HeadlessEngineCommandContextApi
  | HeadlessFrontComponentCommandContextApi;

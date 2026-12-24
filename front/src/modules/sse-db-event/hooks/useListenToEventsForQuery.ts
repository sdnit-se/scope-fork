import {
  type MetadataGqlOperationSignature,
  type RecordGqlOperationSignature,
} from 'twenty-shared/types';

/** It told the old server what a screen wants to hear of, and does nothing any more. `useFind` stays true by itself. */
export const useListenToEventsForQuery = (_ask: {
  queryId: string;
  operationSignature:
    RecordGqlOperationSignature | MetadataGqlOperationSignature;
  skip?: boolean;
  onSseReconnected?: () => void | Promise<void>;
}) => {};

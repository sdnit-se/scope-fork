import { useMemo } from 'react';
import { FieldMetadataType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import {
  type CurrentWorkspaceMember,
  currentWorkspaceMemberState,
} from '@/auth/states/currentWorkspaceMemberState';
import { useApolloCoreClient } from '@/object-metadata/hooks/useApolloCoreClient';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { getObjectPermissionsForObject } from '@/object-metadata/utils/getObjectPermissionsForObject';
import { type RecordGqlOperationFindManyResult } from '@/object-record/graphql/types/RecordGqlOperationFindManyResult';
import { useObjectPermissions } from '@/object-record/hooks/useObjectPermissions';
import { generateFindManyRecordsQuery } from '@/object-record/utils/generateFindManyRecordsQuery';
import { createScopeListPhotos } from '@/scope-list/utils/createScopeListPhotos';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

type Photos = ReturnType<typeof createScopeListPhotos>;

const sessions = new WeakMap<CurrentWorkspaceMember, Map<string, Photos>>();

export const useScopeListPhotos = (
  objectMetadataItems: EnrichedObjectMetadataItem[],
) => {
  const client = useApolloCoreClient();
  const currentWorkspaceMember = useAtomStateValue(currentWorkspaceMemberState);
  const { objectPermissionsByObjectMetadataId } = useObjectPermissions();

  return useMemo(() => {
    const photos = new Map<string, Photos>();
    if (!isDefined(currentWorkspaceMember)) return photos;
    const session =
      sessions.get(currentWorkspaceMember) ?? new Map<string, Photos>();
    sessions.set(currentWorkspaceMember, session);

    for (const objectMetadataItem of objectMetadataItems) {
      const {
        id,
        nameSingular,
        namePlural,
        readableFields,
        imageIdentifierFieldMetadataId,
      } = objectMetadataItem;
      const field = readableFields.find(
        (item) => item.id === imageIdentifierFieldMetadataId,
      );
      if (
        field?.type !== FieldMetadataType.FILES ||
        !field.isActive ||
        !getObjectPermissionsForObject(objectPermissionsByObjectMetadataId, id)
          .canReadObjectRecords
      ) {
        continue;
      }

      const key = [field.id, nameSingular, namePlural, field.name].join(':');
      const images =
        session.get(key) ??
        createScopeListPhotos(field.name, async (ids) => {
          const { data } = await client.query<RecordGqlOperationFindManyResult>(
            {
              query: generateFindManyRecordsQuery({
                objectMetadataItem,
                objectMetadataItems,
                objectPermissionsByObjectMetadataId,
                recordGqlFields: { id: true, [field.name]: true },
              }),
              variables: { filter: { id: { in: ids } }, limit: ids.length },
              fetchPolicy: 'no-cache',
              context: { skipRetry: true, queryDeduplication: false },
            },
          );
          return new Map(
            data?.[namePlural].edges.map(({ node }) => [
              node.id,
              node[field.name]?.[0],
            ]),
          );
        });
      session.set(key, images);
      photos.set(nameSingular, images);
    }
    return photos;
  }, [
    client,
    currentWorkspaceMember,
    objectMetadataItems,
    objectPermissionsByObjectMetadataId,
  ]);
};

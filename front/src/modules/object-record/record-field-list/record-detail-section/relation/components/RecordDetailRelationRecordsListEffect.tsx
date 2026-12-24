import { useGenerateDepthRecordGqlFieldsFromObject } from '@/object-record/graphql/record-gql-fields/hooks/useGenerateDepthRecordGqlFieldsFromObject';
import { useFindManyRecords } from '@/object-record/hooks/useFindManyRecords';
import { useUpsertRecordsInStore } from '@/object-record/record-store/hooks/useUpsertRecordsInStore';

type RecordDetailRelationRecordsListEffectProps = {
  relationRecordIds: string[];
  relationObjectMetadataNameSingular: string;
};

export const RecordDetailRelationRecordsListEffect = ({
  relationRecordIds,
  relationObjectMetadataNameSingular,
}: RecordDetailRelationRecordsListEffectProps) => {
  const { recordGqlFields } = useGenerateDepthRecordGqlFieldsFromObject({
    objectNameSingular: relationObjectMetadataNameSingular,
    depth: 1,
  });

  const { upsertRecordsInStore } = useUpsertRecordsInStore();

  useFindManyRecords({
    objectNameSingular: relationObjectMetadataNameSingular,
    filter: { id: { in: relationRecordIds } },
    limit: relationRecordIds.length,
    recordGqlFields,
    onCompleted: (records) => upsertRecordsInStore({ partialRecords: records }),
  });

  return null;
};

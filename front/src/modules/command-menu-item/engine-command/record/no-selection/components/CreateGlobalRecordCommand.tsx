import { HeadlessEngineCommandWrapperEffect } from '@/command-menu-item/engine-command/components/HeadlessEngineCommandWrapperEffect';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { useBegin } from '@/records/useBegin';

type CreateGlobalRecordCommandProps = {
  objectMetadataItem: EnrichedObjectMetadataItem;
};

export const CreateGlobalRecordCommand = ({
  objectMetadataItem,
}: CreateGlobalRecordCommandProps) => {
  const begin = useBegin();

  return (
    <HeadlessEngineCommandWrapperEffect
      execute={() => begin(objectMetadataItem.nameSingular)}
    />
  );
};

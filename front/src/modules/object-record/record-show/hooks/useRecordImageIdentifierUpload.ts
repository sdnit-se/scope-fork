import { sentence } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';

import { setPicture } from '@/file/pictures';
import { useObjectMetadataItem } from '@/object-metadata/hooks/useObjectMetadataItem';
import { useCanUpdateObjectRecords } from '@/object-record/hooks/useCanUpdateObjectRecords';
import { word } from '~/areas/word';

type UseRecordImageIdentifierUploadParams = {
  objectNameSingular: string;
  recordId: string;
};

/** Pressing the picture of a record gives it another one, where its kind has pictures. A company's is its website's own. */
export const useRecordImageIdentifierUpload = ({
  objectNameSingular,
  recordId,
}: UseRecordImageIdentifierUploadParams) => {
  const { enqueueToast } = useToast();
  const { objectMetadataItem } = useObjectMetadataItem({ objectNameSingular });
  const { canUpdateObjectRecords } =
    useCanUpdateObjectRecords(objectNameSingular);
  const hasPicture = objectMetadataItem.fields.some(
    ({ name, relation }) =>
      relation?.targetObjectMetadata.nameSingular === 'file' && name !== 'logo',
  );

  const onUploadPicture = (file: File) =>
    setPicture(recordId, file).catch((e) => {
      enqueueToast({ status: 'error', children: word(sentence(e)) });
    });

  return {
    onUploadPicture:
      hasPicture && canUpdateObjectRecords ? onUploadPicture : undefined,
  };
};

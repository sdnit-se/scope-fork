import { getObjectRecordIdentifier } from '@/object-metadata/utils/getObjectRecordIdentifier';
import { objectMetadataItemsSelector } from '@/object-metadata/states/objectMetadataItemsSelector';
import { fill } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { KNOWN } from '~/testing/known';

it('says what a record is called, what its picture looks like and where it is', async () => {
  resetJotaiStore();
  await fill(KNOWN);
  const company = jotaiStore
    .get(objectMetadataItemsSelector.atom)
    .find(({ id }) => id === 'company')!;

  expect(
    getObjectRecordIdentifier({
      objectMetadataItem: company,
      record: { id: '7', name: 'Fjell Hull', __typename: 'company' },
    }),
  ).toEqual({
    id: '7',
    name: 'Fjell Hull',
    avatarShape: 'square',
    linkToShowPage: '/object/company/7',
  });
});

import { getPermittedFields } from '@/object-metadata/utils/getPermittedFields';
import { FieldMetadataType } from '~/types/old';

const field = (name: string) => ({
  id: `company.${name}`,
  name,
  label: name,
  type: FieldMetadataType.TEXT,
});
const [name, revenue, address] = ['name', 'revenue', 'address'].map(field);

it('tells the fields that somebody may read from those they may write', () => {
  expect(
    getPermittedFields({
      fields: [name, revenue, address],
      objectPermissions: {
        restrictedFields: {
          [revenue.id]: { canRead: false, canUpdate: false },
          [address.id]: { canRead: true, canUpdate: false },
        },
      },
    }),
  ).toEqual({ readableFields: [name, address], updatableFields: [name] });
});

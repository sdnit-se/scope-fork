import { getLabelIdentifierFieldValue } from '@/object-metadata/utils/getLabelIdentifierFieldValue';
import { FieldMetadataType } from '~/types/old';
import { FIELD_RESTRICTED_ADDITIONAL_PERMISSIONS_REQUIRED } from 'twenty-shared/constants';

const nameField = {
  id: 'company.name',
  name: 'name',
  label: 'Name',
  type: FieldMetadataType.TEXT,
};

describe('getLabelIdentifierFieldValue', () => {
  it('should return the label identifier value', () => {
    expect(
      getLabelIdentifierFieldValue(
        { __typename: 'Company', id: 'company-id', name: 'Acme' },
        nameField,
      ),
    ).toBe('Acme');
  });

  it('should say a restricted name is not shared rather than print the sentinel', () => {
    expect(
      getLabelIdentifierFieldValue(
        {
          __typename: 'Company',
          id: 'company-id',
          name: FIELD_RESTRICTED_ADDITIONAL_PERMISSIONS_REQUIRED,
        },
        nameField,
      ),
    ).toBe('Not shared');
  });

  it('should fall back to the record id without a label identifier field', () => {
    expect(
      getLabelIdentifierFieldValue(
        { __typename: 'Company', id: 'company-id' },
        undefined,
      ),
    ).toBe('company-id');
  });
});

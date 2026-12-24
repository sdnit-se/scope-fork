import { MockedProvider } from '@apollo/client/testing/react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AddressFieldInput } from '@/object-record/record-field/ui/meta-types/input/components/AddressFieldInput';
import { EmailsFieldInput } from '@/object-record/record-field/ui/meta-types/input/components/EmailsFieldInput';
import { FullNameFieldInput } from '@/object-record/record-field/ui/meta-types/input/components/FullNameFieldInput';
import { LinksFieldInput } from '@/object-record/record-field/ui/meta-types/input/components/LinksFieldInput';
import { PhonesFieldInput } from '@/object-record/record-field/ui/meta-types/input/components/PhonesFieldInput';
import {
  clickElsewhere,
  openFieldInputOfRecordWithoutValue as open,
} from '@/object-record/record-field/ui/meta-types/input/components/__tests__/utils/openFieldInputOfRecordWithoutValue';
import { computeDraftValueFromString } from '@/object-record/record-field/ui/utils/computeDraftValueFromString';
import { RecordTitleFullNameFieldInput } from '@/object-record/record-title-cell/components/RecordTitleFullNameFieldInput';
import { FieldMetadataType } from '~/generated-metadata/graphql';

it.each([
  [FieldMetadataType.FULL_NAME, <FullNameFieldInput />],
  [FieldMetadataType.EMAILS, <EmailsFieldInput />],
  [FieldMetadataType.PHONES, <PhonesFieldInput />],
  [FieldMetadataType.LINKS, <LinksFieldInput />],
] as const)('closes an untouched %s without writing', async (type, editor) => {
  const { onClickOutside, onSubmit } = open({ type }, editor);
  await clickElsewhere();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(onClickOutside).toHaveBeenCalledWith(
    expect.objectContaining({ skipPersist: true }),
  );
});

it('leaves an empty record title alone and saves an edited name', async () => {
  const show = () =>
    open(
      { type: FieldMetadataType.FULL_NAME },
      <RecordTitleFullNameFieldInput />,
    );
  const first = show();
  await clickElsewhere();
  expect(first.onClickOutside.mock.calls[0][0].skipPersist).toBe(true);
  first.unmount();
  const second = show();
  await userEvent.type(screen.getAllByRole('textbox')[0], 'Example');
  await clickElsewhere();
  expect(second.onClickOutside.mock.calls[0][0]).toMatchObject({
    skipPersist: false,
    newValue: { firstName: 'Example', lastName: '' },
  });
});

it('preserves a padded name until it is edited, and allows clearing a part', async () => {
  const name = { firstName: '  Test  ', lastName: 'Example' };
  const show = () =>
    open({ type: FieldMetadataType.FULL_NAME }, <FullNameFieldInput />, {
      fieldValue: name,
      draftValue: name,
    });
  const first = show();
  await userEvent.tab();
  expect(first.onTab).toHaveBeenCalledWith(
    expect.objectContaining({ skipPersist: true }),
  );
  first.unmount();
  const second = show();
  await userEvent.clear(second.input);
  await userEvent.type(second.input, 'Test');
  await clickElsewhere();
  expect(second.onClickOutside.mock.calls[0][0]).toMatchObject({
    skipPersist: false,
    newValue: { firstName: 'Test', lastName: '' },
  });
});

it('saves a character that opened the name editor', async () => {
  const fieldDefinition = { type: FieldMetadataType.FULL_NAME } as const;
  const draftValue = computeDraftValueFromString({
    fieldDefinition,
    value: 'X',
  });
  const { onTab } = open(fieldDefinition, <FullNameFieldInput />, {
    fieldValue: null,
    draftValue,
  });
  await userEvent.tab();
  expect(onTab).toHaveBeenCalledWith({
    skipPersist: false,
    newValue: { firstName: 'X', lastName: '' },
  });
});

it('keeps an address suggestion until chosen and saves an edited street', async () => {
  const initial = {
    addressLat: null,
    addressLng: null,
    addressCountry: 'Sweden',
  };
  const show = () =>
    open(
      { type: FieldMetadataType.ADDRESS },
      <MockedProvider>
        <AddressFieldInput />
      </MockedProvider>,
      {
        fieldValue: null,
        draftValue: initial,
      },
    );
  const first = show();
  await clickElsewhere();
  expect(first.onClickOutside.mock.calls[0][0].skipPersist).toBe(true);
  first.unmount();
  const picked = show();
  await userEvent.click(screen.getByText('Sweden'));
  await userEvent.click(await screen.findByRole('option', { name: 'Sweden' }));
  await clickElsewhere();
  expect(picked.onClickOutside.mock.calls[0][0]).toMatchObject({
    skipPersist: false,
    newValue: { addressCountry: 'Sweden' },
  });
  picked.unmount();
  const second = show();
  await userEvent.type(
    screen.getByPlaceholderText('Adress 1'),
    '17 Example Road',
  );
  await clickElsewhere();
  expect(second.onClickOutside.mock.calls[0][0]).toMatchObject({
    skipPersist: false,
    newValue: { ...initial, addressStreet1: '17 Example Road' },
  });
});

it('does not resubmit a saved item when the editor closes', async () => {
  const { input, onSubmit, onClickOutside } = open(
    { type: FieldMetadataType.EMAILS },
    <EmailsFieldInput />,
  );
  await userEvent.type(input, 'new@example.org{Enter}');
  expect(onSubmit).toHaveBeenCalledTimes(1);
  await clickElsewhere();
  expect(onClickOutside).toHaveBeenCalledWith(
    expect.objectContaining({ skipPersist: true }),
  );
  expect(screen.getByText('new@example.org')).toBeVisible();
});

import { useAddressField } from '@/object-record/record-field/ui/meta-types/hooks/useAddressField';
import { type FieldAddressDraftValue } from '@/object-record/record-field/ui/types/FieldInputDraftValue';
import { AddressInput } from '@/ui/field/input/components/AddressInput';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';

import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';
import { useContext, useState } from 'react';
import { isDeeplyEqual } from '~/utils/isDeeplyEqual';
import { castAsNumberOrNull } from '~/utils/cast-as-number-or-null';
import { normalizeAddressFieldValueForPersist } from '@/object-record/record-field/ui/utils/normalizeAddressFieldValueForPersist';

export const AddressFieldInput = () => {
  const { draftValue, setDraftValue, fieldDefinition } = useAddressField();

  const { onEnter, onTab, onShiftTab, onEscape, onClickOutside } = useContext(
    FieldInputEventContext,
  );

  const convertToAddress = (
    newAddress: FieldAddressDraftValue | undefined,
  ): FieldAddressDraftValue => {
    return normalizeAddressFieldValueForPersist({
      addressStreet1: newAddress?.addressStreet1 ?? '',
      addressStreet2: newAddress?.addressStreet2 ?? null,
      addressCity: newAddress?.addressCity ?? null,
      addressState: newAddress?.addressState ?? null,
      addressCountry: newAddress?.addressCountry ?? null,
      addressPostcode: newAddress?.addressPostcode ?? null,
      addressLat: castAsNumberOrNull(newAddress?.addressLat),
      addressLng: castAsNumberOrNull(newAddress?.addressLng),
    });
  };
  const [openingAddress] = useState(() => convertToAddress(draftValue));
  const [pickedCountry, setPickedCountry] = useState(false);
  const getExitArgs = (address: FieldAddressDraftValue) => {
    const newValue = convertToAddress(address);
    return {
      newValue,
      skipPersist: !pickedCountry && isDeeplyEqual(newValue, openingAddress),
    };
  };
  const settings = fieldDefinition.metadata.settings;

  const subFields =
    settings && 'subFields' in settings ? settings.subFields : undefined;

  const handleEnter = (newAddress: FieldAddressDraftValue) => {
    onEnter?.(getExitArgs(newAddress));
  };

  const handleTab = (newAddress: FieldAddressDraftValue) => {
    onTab?.(getExitArgs(newAddress));
  };

  const handleShiftTab = (newAddress: FieldAddressDraftValue) => {
    onShiftTab?.(getExitArgs(newAddress));
  };

  const handleEscape = (newAddress: FieldAddressDraftValue) => {
    onEscape?.(getExitArgs(newAddress));
  };

  const handleClickOutside = ({
    event,
    newAddress,
  }: {
    event: MouseEvent | TouchEvent;
    newAddress: FieldAddressDraftValue;
  }) => {
    onClickOutside?.({ ...getExitArgs(newAddress), event });
  };

  const handleChange = (
    newAddress: FieldAddressDraftValue,
    field?: keyof FieldAddressDraftValue,
  ) => {
    if (field === 'addressCountry') setPickedCountry(true);
    setDraftValue(convertToAddress(newAddress));
  };

  const instanceId = useAvailableComponentInstanceIdOrThrow(
    RecordFieldComponentInstanceContext,
  );

  return (
    <AddressInput
      instanceId={instanceId}
      value={convertToAddress(draftValue)}
      onClickOutside={handleClickOutside}
      onEnter={handleEnter}
      onEscape={handleEscape}
      onChange={handleChange}
      onTab={handleTab}
      onShiftTab={handleShiftTab}
      subFields={subFields}
    />
  );
};

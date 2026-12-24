import { FieldMetadataType } from 'twenty-shared/types';

import { useFieldLinkClick } from '@/object-record/record-field/ui/meta-types/hooks/useFieldLinkClick';
import { useFieldFocus } from '@/object-record/record-field/ui/hooks/useFieldFocus';
import { usePhonesFieldDisplay } from '@/object-record/record-field/ui/meta-types/hooks/usePhonesFieldDisplay';
import { PhonesDisplay } from '@/ui/field/display/components/PhonesDisplay';

export const PhonesFieldDisplay = () => {
  const { fieldValue, fieldDefinition } = usePhonesFieldDisplay();
  const { isFocused } = useFieldFocus();
  const handleClick = useFieldLinkClick(
    FieldMetadataType.PHONES,
    fieldDefinition.metadata.settings?.clickAction,
  );

  return (
    <PhonesDisplay
      value={fieldValue}
      onPhoneNumberClick={handleClick}
      isFocused={isFocused}
    />
  );
};

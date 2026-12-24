import { FieldMetadataType } from 'twenty-shared/types';

import { useOpenEmailInAppOrFallback } from '@/activities/emails/hooks/useOpenEmailInAppOrFallback';
import { useFieldLinkClick } from '@/object-record/record-field/ui/meta-types/hooks/useFieldLinkClick';
import { useEmailsFieldDisplay } from '@/object-record/record-field/ui/meta-types/hooks/useEmailsFieldDisplay';
import { EmailsDisplay } from '@/ui/field/display/components/EmailsDisplay';

export const EmailsFieldDisplay = () => {
  const { fieldValue, fieldDefinition } = useEmailsFieldDisplay();
  const { openEmail } = useOpenEmailInAppOrFallback();
  const handleClick = useFieldLinkClick(
    FieldMetadataType.EMAILS,
    fieldDefinition.metadata.settings?.clickAction,
    openEmail,
  );

  return <EmailsDisplay value={fieldValue} onEmailClick={handleClick} />;
};

import { FieldMetadataType } from 'twenty-shared/types';

import { useFieldLinkClick } from '@/object-record/record-field/ui/meta-types/hooks/useFieldLinkClick';
import { useLinksFieldDisplay } from '@/object-record/record-field/ui/meta-types/hooks/useLinksFieldDisplay';
import { LinksDisplay } from '@/ui/field/display/components/LinksDisplay';

export const LinksFieldDisplay = () => {
  const { fieldValue, fieldDefinition } = useLinksFieldDisplay();
  const handleClick = useFieldLinkClick(
    FieldMetadataType.LINKS,
    fieldDefinition.metadata.settings?.clickAction,
  );

  return <LinksDisplay value={fieldValue} onLinkClick={handleClick} />;
};

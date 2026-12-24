import { useLingui } from '@lingui/react/macro';
import { type MouseEvent } from 'react';
import {
  FieldMetadataSettingsOnClickAction,
  FieldMetadataType,
} from 'twenty-shared/types';

import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

export const useFieldLinkClick = (
  type: FieldMetadataType,
  action?: FieldMetadataSettingsOnClickAction,
  openEmail?: (email: string) => void,
) => {
  const { t } = useLingui();
  const { copyToClipboard } = useCopyToClipboard();

  return (value: string, event: MouseEvent<HTMLElement>) => {
    if (action === FieldMetadataSettingsOnClickAction.COPY) {
      event.preventDefault();
      copyToClipboard(
        value,
        type === FieldMetadataType.EMAILS
          ? t`Email copied to clipboard`
          : type === FieldMetadataType.PHONES
            ? t`Phone number copied to clipboard`
            : t`Link copied to clipboard`,
      );
    } else if (
      openEmail &&
      (action ?? FieldMetadataSettingsOnClickAction.OPEN_IN_APP) ===
        FieldMetadataSettingsOnClickAction.OPEN_IN_APP
    ) {
      event.preventDefault();
      openEmail(value);
    }
  };
};

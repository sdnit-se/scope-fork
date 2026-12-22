import { css } from '@linaria/core';
import { parsePhoneNumber } from 'libphonenumber-js';
import {
  FieldMetadataType,
  type FieldMetadataSettingsOnClickAction,
} from 'twenty-shared/types';
import {
  getAbsoluteUrlOrThrow,
  getSafeUrl,
  getUrlHostnameOrThrow,
} from 'twenty-shared/utils';
import { themeCssVariables } from 'twenty-ui/theme';

import { useFieldLinkClick } from '@/object-record/record-field/ui/meta-types/hooks/useFieldLinkClick';
import { getFieldLinkDefinedLinks } from '@/object-record/record-field/ui/meta-types/input/utils/getFieldLinkDefinedLinks';
import { createPhonesFromFieldValue } from '@/object-record/record-field/ui/meta-types/input/utils/phonesUtils';
import {
  type FieldEmailsValue,
  type FieldLinksValue,
  type FieldPhonesValue,
} from '@/object-record/record-field/ui/types/FieldMetadata';
import { checkUrlType } from '@/ui/field/display/utils/checkUrlType';
import { getDisplayValueByUrlType } from '@/ui/field/display/utils/getDisplayValueByUrlType';
import { isSocialLinkType } from '@/ui/field/display/utils/isSocialLinkType';

const linksClassName = css`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  overflow: hidden;
  width: 100%;
`;

const linkClassName = css`
  align-items: center;
  background: ${themeCssVariables.background.transparent.lighter};
  border: 1px solid ${themeCssVariables.border.color.strong};
  border-radius: ${themeCssVariables.border.radius.pill};
  box-sizing: content-box;
  color: ${themeCssVariables.font.color.primary};
  corner-shape: round;
  display: inline-flex;
  flex-shrink: 0;
  height: calc(${themeCssVariables.spacing[3]} - 2px);
  justify-content: center;
  max-width: calc(100% - 2 * ${themeCssVariables.spacing[2]} - 2px);
  padding: ${themeCssVariables.spacing[1]} ${themeCssVariables.spacing[2]};
  text-decoration: none;
  user-select: none;

  &:hover {
    background: ${themeCssVariables.background.transparent.light};
  }
`;

const labelClassName = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

type ScopeListLink = {
  label: string;
  href: string;
  value: string;
  dir?: 'ltr';
};

const toLinks = (type: FieldMetadataType, value: unknown): ScopeListLink[] => {
  switch (type) {
    case FieldMetadataType.LINKS:
      return getFieldLinkDefinedLinks(value as FieldLinksValue).flatMap(
        ({ url, label }) => {
          try {
            const href = getAbsoluteUrlOrThrow(url);
            const urlType = checkUrlType(href);
            const name = isSocialLinkType(urlType)
              ? label || getDisplayValueByUrlType({ type: urlType, href })
              : label || getUrlHostnameOrThrow(href);

            return name ? [{ label: name, href, value: href }] : [];
          } catch {
            return [];
          }
        },
      );
    case FieldMetadataType.EMAILS: {
      const emails = value as FieldEmailsValue;

      return [emails.primaryEmail, ...(emails.additionalEmails ?? [])]
        .filter((email) => email !== '')
        .map((email) => ({
          label: email,
          value: email,
          href: `mailto:${email}`,
        }));
    }
    default:
      return createPhonesFromFieldValue(value as FieldPhonesValue).map(
        ({ number, callingCode }) => {
          try {
            const phone = parsePhoneNumber(callingCode + number);

            return {
              value: callingCode + number,
              label: phone.formatInternational(),
              href: phone.getURI(),
              dir: 'ltr' as const,
            };
          } catch {
            return {
              value: callingCode + number,
              label: callingCode + number,
              href: '',
              dir: 'ltr' as const,
            };
          }
        },
      );
  }
};

export const ScopeListLinks = ({
  type,
  value,
  clickAction,
  openEmail,
}: {
  type: FieldMetadataType;
  value: unknown;
  clickAction?: FieldMetadataSettingsOnClickAction;
  openEmail?: (email: string) => void;
}) => {
  const handleClick = useFieldLinkClick(type, clickAction, openEmail);
  return (
    <div className={linksClassName}>
      {toLinks(type, value).map(({ label, href, dir, value: linkValue }) => (
        <a
          className={linkClassName}
          key={href + label}
          href={getSafeUrl(href)}
          target="_blank"
          rel="noreferrer"
          dir={dir}
          onClick={(event) => {
            event.stopPropagation();
            handleClick(linkValue, event);
          }}
        >
          <span data-scope-label="" className={labelClassName}>
            {label}
          </span>
        </a>
      ))}
    </div>
  );
};

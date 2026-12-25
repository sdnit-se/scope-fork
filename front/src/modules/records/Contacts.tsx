import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { parsePhoneNumber } from 'libphonenumber-js';
import { type Field } from 'scope';
import {
  getAbsoluteUrlOrThrow,
  getUrlHostnameOrThrow,
} from 'twenty-shared/utils';
import { OverflowingList } from 'twenty-ui/components/layout';

import { lookOf } from '@/records/values';
import { checkUrlType } from '@/ui/field/display/utils/checkUrlType';
import { getDisplayValueByUrlType } from '@/ui/field/display/utils/getDisplayValueByUrlType';
import { RoundedLink } from '@/ui/navigation/link/components/RoundedLink/RoundedLink';
import { useWriteTo } from '~/areas/mail/useWriteTo';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

/** The ways to reach somebody that a field can hold: addresses, phone numbers and places on the web. */
export type Way = 'mail' | 'phone' | 'web';

export const wayOf = (field: Field): Way | undefined => {
  if (field.type === 'email' || field.type === 'emails') return 'mail';
  if (field.type === 'phone' || field.type === 'phones') return 'phone';
  if (field.type === 'web') return 'web';
  const { as } = lookOf(field);

  return as === 'phone' || as === 'web' ? as : undefined;
};

/** Where a way to somebody leads, and how it is written. */
export const led = (way: Way, text: string) => {
  try {
    if (way === 'mail') return { href: `mailto:${text}`, label: text };
    if (way === 'phone') {
      const phone = parsePhoneNumber(text);

      return { href: phone.getURI(), label: phone.formatInternational() };
    }
    const href = getAbsoluteUrlOrThrow(text);

    return {
      href,
      label:
        getDisplayValueByUrlType({ type: checkUrlType(href), href }) ??
        // A browser writes å, ä and ö in a name with other letters.
        (getUrlHostnameOrThrow(href).includes('xn--')
          ? href.replace(/^\w+:\/\//, '').split(/[/?#:]/)[0]
          : getUrlHostnameOrThrow(href)),
    };
  } catch {
    return { href: '', label: text };
  }
};

export const useCopy = () => {
  const { copyToClipboard } = useCopyToClipboard();

  return (way: Way | undefined, text: string) =>
    copyToClipboard(
      text,
      way === 'mail'
        ? t`Email copied to clipboard`
        : way === 'phone'
          ? t`Phone number copied to clipboard`
          : way === 'web'
            ? t`Link copied to clipboard`
            : undefined,
    );
};

const StyledRow = styled.div`
  align-items: center;
  display: flex;
  gap: 4px;
  max-width: 100%;
  overflow: hidden;
  width: 100%;
`;

type ContactsProps = {
  way: Way;
  all: string[];
  /** Whether a click copies instead of leading there. */
  copies?: boolean;
  /** Shows how many there are beside what there is room for, as under the pointer. */
  counted?: boolean;
};

/** Each address, number or link is a link of its own. A click beside them is for whoever shows them. */
export const Contacts = ({ way, all, copies, counted }: ContactsProps) => {
  const writeTo = useWriteTo();
  const copy = useCopy();

  const links = all.map((text) => {
    const { href, label } = led(way, text);

    return (
      <RoundedLink
        key={text}
        href={href}
        label={label}
        dir={way === 'phone' ? 'ltr' : undefined}
        onClick={(event) => {
          if (!copies && way !== 'mail') return;
          event.preventDefault();
          if (copies) copy(way, text);
          else void writeTo(text);
        }}
      />
    );
  });

  return counted ? (
    <OverflowingList overflowLabel={t`Show all items`} showOverflowCount>
      {links}
    </OverflowingList>
  ) : (
    <StyledRow>{links}</StyledRow>
  );
};

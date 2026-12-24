import { useLingui } from '@lingui/react';
import { enUS } from 'date-fns/locale/en-US';
import { sv } from 'date-fns/locale/sv';

/** How dates are said in the language that is spoken. */
export const useDates = () =>
  useLingui().i18n.locale === 'sv-SE' ? sv : enUS;

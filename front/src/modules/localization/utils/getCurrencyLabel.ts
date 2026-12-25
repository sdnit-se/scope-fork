import { CURRENCY_CODE_LABELS } from 'twenty-shared/constants';
import { isDefined } from 'twenty-shared/utils';

const ENGLISH: Partial<Record<string, { label: string }>> =
  CURRENCY_CODE_LABELS;

export const getCurrencyLabel = ({
  currencyCode,
  locale,
}: {
  currencyCode: string;
  locale: string;
}): string => {
  const english = ENGLISH[currencyCode]?.label;

  if (locale.startsWith('en') && isDefined(english)) {
    return english;
  }

  try {
    return (
      new Intl.DisplayNames([locale], {
        type: 'currency',
        fallback: 'none',
      }).of(currencyCode) ??
      english ??
      currencyCode
    );
  } catch {
    return english ?? currencyCode;
  }
};

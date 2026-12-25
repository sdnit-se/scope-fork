import { type Field } from 'scope';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { getSeparatorsForNumberFormat } from '@/localization/utils/getSeparatorsForNumberFormat';
import { amountIn, shareFrom } from '@/records/numbers';
import { lookOf } from '@/records/values';

/** How a number or an amount is typed and shown: a share as so many per cent, and all with the reader's own decimal mark. */
export const useNumbers = (field?: Field) => {
  const { numberFormat } = useNumberFormat();
  const marks = getSeparatorsForNumberFormat(numberFormat);
  const { as, currency } = field ? lookOf(field) : {};
  const isShare = as === 'percent';

  return {
    isShare,
    marks,
    /** An amount may be in another currency than those that are new. */
    read: (text: string, now = currency) =>
      isShare ? shareFrom(text) : amountIn(text, marks, now),
    write: (value: unknown) =>
      String(isShare ? +(Number(value) * 100).toPrecision(15) : value).replace(
        '.',
        marks.radix,
      ),
  };
};

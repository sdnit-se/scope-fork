import { useCallback, useContext } from 'react';
import { type Field, type Money } from 'scope';
import { formatToShortNumber } from 'twenty-shared/utils';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { dateLocaleState } from '@/localization/states/dateLocaleState';
import { formatDateISOStringToCustomUnicodeFormat } from '@/localization/utils/formatDateISOStringToCustomUnicodeFormat';
import { formatDateISOStringToDate } from '@/localization/utils/formatDateISOStringToDate';
import { formatDateISOStringToDateTime } from '@/localization/utils/formatDateISOStringToDateTime';
import { formatDateISOStringToRelativeDate } from '@/localization/utils/formatDateISOStringToRelativeDate';
import { lookOf } from '@/records/values';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { UserContext } from '@/users/contexts/UserContext';

/** How an amount without its currency, a figure, a day and a time are written for whoever reads them. */
export const useWritten = () => {
  const { formatNumber } = useNumberFormat();
  const { dateFormat, timeFormat, timeZone } = useContext(UserContext);
  const { localeCatalog } = useAtomStateValue(dateLocaleState);

  return useCallback(
    (field: Field, value: unknown): string => {
      const { as, decimals, pattern } = lookOf(field);
      if (field.type === 'money' || field.type === 'number') {
        const isMoney = field.type === 'money';
        const figure = isMoney ? (value as Money).amount : Number(value);
        if (as === 'percent')
          return `${formatNumber(figure * 100, { decimals })}%`;

        return as === 'short' || (isMoney && as === undefined)
          ? formatToShortNumber(figure)
          : formatNumber(figure, { decimals });
      }
      const isDay = field.type === 'date';
      const date = String(value);
      if (as === 'relative') {
        return formatDateISOStringToRelativeDate({
          isoDate: date,
          timeZone,
          localeCatalog,
          isDayMaximumPrecision: isDay,
        });
      }
      // A date has no zone, so it is the same day wherever one is.
      const here = {
        date,
        timeZone: isDay ? 'UTC' : timeZone,
        localeCatalog,
      };
      if (pattern !== undefined) {
        return formatDateISOStringToCustomUnicodeFormat({
          ...here,
          dateFormat: pattern,
        });
      }

      return isDay
        ? formatDateISOStringToDate({ ...here, dateFormat })
        : formatDateISOStringToDateTime({ ...here, dateFormat, timeFormat });
    },
    [formatNumber, dateFormat, timeFormat, timeZone, localeCatalog],
  );
};

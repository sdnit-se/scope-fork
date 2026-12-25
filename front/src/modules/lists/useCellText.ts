import { t } from '@lingui/core/macro';
import { type Field, type Linked, type Links, type Money } from 'scope';
import { Temporal } from 'temporal-polyfill';

import { plain } from '@/activities/plain';
import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { getSeparatorsForNumberFormat } from '@/localization/utils/getSeparatorsForNumberFormat';
import { wayOf } from '@/records/Contacts';
import { wordOf } from '@/records/Shown';
import { allIn, lookOf, type Row } from '@/records/values';
import { useTypedDates } from '@/ui/input/components/internal/date/hooks/useTypedDates';

/** What stands in a cell as somebody would write it, for it to be copied elsewhere. Nothing in it is rounded or cut off. */
export const useCellText = () => {
  const { now, writeDay, writeMoment } = useTypedDates();
  const zone = now.timeZoneId;
  const { numberFormat } = useNumberFormat();
  const { radix } = getSeparatorsForNumberFormat(numberFormat);

  return (field: Field, row: Row): string => {
    const value = row[field.name];
    if (wayOf(field) !== undefined) return allIn(field, row).join(', ');
    if (value === null || value === undefined) return '';
    const number = (one: number) => String(one).replace('.', radix);
    switch (field.type) {
      case 'money':
        return number((value as Money).amount);
      case 'number':
        return lookOf(field).as === 'percent' ? `${number(+(Number(value) * 100).toPrecision(15))} %` : number(Number(value));
      case 'flag':
        return value ? t`Yes` : t`No`;
      // As it can be typed or pasted again.
      case 'date':
        return writeDay(Temporal.PlainDate.from(String(value)));
      case 'time':
        return writeMoment(Temporal.Instant.from(String(value)).toZonedDateTimeISO(zone));
      case 'link':
      case 'any':
        return (value as Linked).name ?? '';
      case 'links':
        return (value as Links).first.map(({ name }) => name).join(', ');
      case 'prose':
        return plain(String(value)).join('\n');
      case 'data':
        return JSON.stringify(value);
      case 'secret':
        return '';
      default:
        return (Array.isArray(value) ? value : [value]).map((one) => (field.choices ? wordOf(field.choices.find(({ is }) => is === one) ?? { is: String(one) }) : String(one))).join(', ');
    }
  };
};

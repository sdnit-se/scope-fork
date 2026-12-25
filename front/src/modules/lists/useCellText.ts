import { t } from '@lingui/core/macro';
import { useCallback } from 'react';
import { type Field, type Linked, type Links, type Money } from 'scope';

import { plain } from '@/activities/plain';
import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { getSeparatorsForNumberFormat } from '@/localization/utils/getSeparatorsForNumberFormat';
import { wayOf } from '@/records/Contacts';
import { wordOf } from '@/records/Shown';
import { allIn, lookOf, type Row } from '@/records/values';
import { useWritten } from '@/records/written';

/** What stands in a cell as somebody would write it, for it to be copied elsewhere. Nothing in it is rounded or cut off. */
export const useCellText = () => {
  const written = useWritten();
  const { numberFormat } = useNumberFormat();
  const { radix } = getSeparatorsForNumberFormat(numberFormat);

  return useCallback(
    (field: Field, row: Row): string => {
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
        case 'time':
          return written({ ...field, shown: undefined, common: false }, value);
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
    },
    [written, radix],
  );
};

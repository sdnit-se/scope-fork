import { isNonEmptyString, isNumber } from '@sniptt/guards';
import BigNumber from 'bignumber.js';
import { FieldMetadataType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { type FormFieldCurrencyValue } from '@/object-record/record-field/ui/types/FieldMetadata';
import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';

export const sumScopeListColumn = (
  rows: ScopeListRow[],
  field: Pick<FieldMetadataItem, 'name' | 'type'>,
) => {
  let total: BigNumber | undefined;
  let currency: string | undefined;

  for (const row of rows) {
    const value = row.cellByFieldName[field.name]?.value;
    if (!isDefined(value)) continue;

    let amount = value;
    if (field.type === FieldMetadataType.CURRENCY) {
      const { amountMicros, currencyCode } = value as FormFieldCurrencyValue;
      if (!isDefined(amountMicros)) continue;
      if (!currencyCode || (isDefined(currency) && currencyCode !== currency)) {
        return undefined;
      }
      currency = currencyCode;
      amount = amountMicros;
    }

    if (isNumber(amount) || isNonEmptyString(amount)) {
      total = total ? total.plus(amount) : new BigNumber(amount);
    }
  }

  return total?.isFinite() ? total.toNumber() : undefined;
};

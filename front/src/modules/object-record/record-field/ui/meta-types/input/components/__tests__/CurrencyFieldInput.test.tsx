import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CurrencyFieldInput } from '@/object-record/record-field/ui/meta-types/input/components/CurrencyFieldInput';
import { openFieldInputOfRecordWithoutValue } from '@/object-record/record-field/ui/meta-types/input/components/__tests__/utils/openFieldInputOfRecordWithoutValue';
import { FieldMetadataType } from '~/generated-metadata/graphql';

it('sends only edits made in this amount editor, including a currency picked without an amount', async () => {
  const close = async (
    amount: string,
    currencyCode: string | null,
    typed?: string,
    picked?: string,
    openingKey?: string,
  ) => {
    const { input, onTab, unmount } = openFieldInputOfRecordWithoutValue(
      {
        type: FieldMetadataType.CURRENCY,
        defaultValue: { currencyCode: "'GBP'" },
      },
      <CurrencyFieldInput />,
      {
        fieldValue: {
          amountMicros: amount ? Number(amount) * 1_000_000 : null,
          currencyCode,
        },
        draftValue: {
          amount: openingKey ?? amount,
          currencyCode: currencyCode ?? '',
        },
      },
    );
    if (typed !== undefined) {
      await userEvent.clear(input);
      if (typed) await userEvent.type(input, typed);
    }
    if (picked) {
      await userEvent.click(screen.getByText(currencyCode ?? 'GBP'));
      await userEvent.click(await screen.findByText(picked, { exact: false }));
    }
    await userEvent.click(input);
    await userEvent.tab();
    unmount();
    const { skipPersist, newValue } = onTab.mock.calls[0][0];
    return skipPersist
      ? undefined
      : [newValue.amountMicros, newValue.currencyCode];
  };

  expect(await close('', null, undefined, undefined, '5')).toEqual([
    5_000_000,
    'GBP',
  ]);
  for (const code of [null, 'EUR']) {
    expect(await close('', code)).toBeUndefined();
    expect(await close('', code, '')).toBeUndefined();
    expect(await close('', code, '17')).toEqual([17_000_000, code ?? 'GBP']);
    expect(await close('', code, undefined, 'SEK')).toEqual([null, 'SEK']);
    expect(await close('', code, '17', 'SEK')).toEqual([17_000_000, 'SEK']);
  }
  expect(await close('12.50', 'EUR')).toBeUndefined();
  expect(await close('12.50', 'EUR', '')).toEqual([null, 'EUR']);
  expect(await close('12.50', 'EUR', '17')).toEqual([17_000_000, 'EUR']);
  expect(await close('12.50', 'EUR', undefined, 'SEK')).toEqual([
    12_500_000,
    'SEK',
  ]);
  expect(await close('12.50', 'EUR', '17', 'SEK')).toEqual([17_000_000, 'SEK']);
  expect(await close('12.50', 'EUR', '', 'SEK')).toEqual([null, 'SEK']);
  expect(await close('12.50', null)).toBeUndefined();
});

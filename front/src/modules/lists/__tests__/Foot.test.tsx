import { render } from '@testing-library/react';

import { Figure } from '@/lists/Foot';
import { around, field, kind } from '@/records/__tests__/cell';

it('writes amounts in two currencies as one text, which ends in dots where there is no room for it', () => {
  const amount = field('amount', { type: 'money', shown: { as: 'short' } });
  const { World } = around([kind('deal', [amount])]);
  const { container } = render(<Figure field={amount} column={{ field: 'amount', total: 'sum' }} group={{ key: null, count: 3, amount: { SEK: 1_200_000, USD: 100_000 } }} />, { wrapper: World });

  expect(container.innerHTML.replaceAll('&nbsp;', ' ')).toContain('SEK 1.2M + $100k');
});

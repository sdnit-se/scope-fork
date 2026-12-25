import { render } from '@testing-library/react';

import { Figure } from '@/lists/Foot';
import { around, field, kind } from '@/records/__tests__/cell';

it('writes amounts in two currencies beside each other, in a foot that is one line high', () => {
  const amount = field('amount', { type: 'money', shown: { as: 'short' } });
  const { World } = around([kind('deal', [amount])]);
  const { container } = render(<Figure field={amount} column={{ field: 'amount', total: 'sum' }} group={{ key: null, count: 3, amount: { SEK: 1_200_000, USD: 100_000 } }} />, { wrapper: World });

  expect(container).toHaveTextContent('SEK 1.2M + $100k');
  for (const one of container.querySelectorAll('span[style]')) expect(one).toHaveStyle({ display: 'inline-flex' });
  expect(container.querySelectorAll('span[style]')).toHaveLength(2);
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { type Where } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { Tests, wholeTest } from '~/areas/dashboards/Tests';

const deal = kind('deal', [
  field('name'),
  field('chance', { type: 'number', shown: { as: 'percent' } }),
  field('amount', { type: 'money' }),
]);

/** What a chart asks after somebody has typed this for the value of a test that is there. */
const typed = async (test: Where, text: string) => {
  const { World } = around([deal]);
  const asked: (Where | undefined)[] = [];
  const Panel = () => {
    const [now, setNow] = useState<Where | undefined>(test);
    return (
      <Tests
        kind="deal"
        test={now}
        onTest={(next) => {
          asked.push(next);
          setNow(next);
        }}
      />
    );
  };
  render(<Panel />, { wrapper: World });
  const box = screen.getByRole('textbox', { name: 'Värde' });
  const was = (box as HTMLInputElement).value;
  await userEvent.clear(box);
  await userEvent.type(box, text);
  return { was, box, asked: asked.at(-1) };
};

it('reads a share as so many per cent', async () => {
  const { was, asked } = await typed({ field: 'chance', from: 0.5 }, '12,5');
  expect(was).toBe('50');
  expect(asked).toEqual({ all: [{ field: 'chance', from: 0.125 }] });
});

it('reads an amount as people write one, and says when it cannot', async () => {
  const { box, asked } = await typed({ field: 'amount', from: 1 }, '1 250 000');
  expect(asked).toEqual({ all: [{ field: 'amount', from: 1250000 }] });
  await userEvent.type(box, ' st');
  expect(screen.getByText(/^Talet kunde inte läsas/)).toBeVisible();
});

it('keeps an upper limit that came from the old program, and says what it is', async () => {
  const limit = { field: 'amount', to: 100000 };
  expect(wholeTest({ all: [limit] })).toEqual({ all: [limit] });
  expect(wholeTest({ words: 'Volvo' })).toEqual({ words: 'Volvo' });
  const { was, asked } = await typed(limit, '250 000');
  expect(screen.getByText('högst')).toBeVisible();
  expect(was).toBe('100000');
  expect(asked).toEqual({ all: [{ field: 'amount', to: 250000 }] });
});

it('reads from and to the same number as exactly that', async () => {
  const { was, asked } = await typed({ field: 'amount', from: 5, to: 5 }, '7');
  expect(screen.getByText('är')).toBeVisible();
  expect(was).toBe('5');
  expect(asked).toEqual({ all: [{ field: 'amount', is: 7 }] });
});

import { amountIn } from '@/records/numbers';
import { amountFrom } from '~/areas/customers/amount';

const swedish = { thousandsSeparator: ' ', radix: ',' };
const english = { thousandsSeparator: ',', radix: '.' };
const from = (typed: string, marks = swedish) =>
  amountFrom(typed, (text) => amountIn(text, marks));

test('an amount is read the way people write one, and what could be two is asked about', () => {
  for (const [typed, amount] of [
    ['150 000', 150_000],
    ['150000 kr', 150_000],
    ['150 000', 150_000],
    ['1 500 000,00', 1_500_000],
    ['1.500.000', 1_500_000],
    ['150 000,50', 150_000.5],
    ['850 tkr', 850_000],
    ['1,25 mkr', 1_250_000],
    ['950 000:-', 950_000],
    ['0', 0],
    ['', null],
    ['  ', null],
  ] as const)
    expect(from(typed)).toBe(amount);

  for (const [typed, sorry] of [
    ['150.000', 'without points'],
    ['150.000 kr', 'without points'],
    ['850 EUR', 'could not be read'],
    ['-100', 'cannot be negative'],
    ['−100', 'cannot be negative'],
    ['about 150', 'could not be read'],
    ['1e6', 'could not be read'],
    ['99 999 999 999 999', 'too large'],
  ])
    expect(from(typed)).toEqual({
      sorry: expect.stringContaining(sorry),
    });
});

test('45,000 is forty-five thousand to whoever parts thousands with a comma', () => {
  expect(from('45,000', english)).toBe(45_000);
  expect(from('1,250.50', english)).toBe(1250.5);
});

import {
  amountIn,
  inThrees,
  numberFrom,
  shareFrom,
} from '@/records/numbers';

it.each([
  ['150 000,50', 150000.5],
  ['150 000,50', 150000.5],
  ['1.200.000', 1200000],
  ['1.234,5', 1234.5],
  ['1,234.5', 1234.5],
  ['1,5', 1.5],
  ['1,250', 1.25],
  ['0.125', 0.125],
  ['-12', -12],
  ['−12,5', -12.5],
  [',5', 0.5],
  ["1'000", 1000],
  ['', null],
  ['  ', null],
  // It is a hundred and fifty to some and a hundred and fifty thousand to others.
  ['150.000', undefined],
  ['12 kr', undefined],
  ['12 %', undefined],
  ['1,2,3', undefined],
  ['1.234.56', undefined],
  ['-', undefined],
  ['.', undefined],
])('reads %p as %p', (typed, number) => {
  expect(numberFrom(typed)).toBe(number);
});

it('keeps a share as a part of one', () => {
  expect(shareFrom('12,5')).toBe(0.125);
  expect(shareFrom('7%')).toBe(0.07);
  expect(shareFrom('')).toBeNull();
  expect(shareFrom('half')).toBeUndefined();
});

describe('an amount', () => {
  const swedish = { thousandsSeparator: ' ', radix: ',' };
  const english = { thousandsSeparator: ',', radix: '.' };
  const german = { thousandsSeparator: '.', radix: ',' };

  it.each([
    ['125 000,50', swedish, 125000.5],
    ['125 000,50', english, 125000.5],
    ['12,5', english, 12.5],
    ['1,250', english, 1250],
    ['1,250,000.5', english, 1250000.5],
    ['150.000', german, 150000],
    ['150.000', swedish, undefined],
    ['75 000 kr', swedish, 75000],
    ['', swedish, null],
    ['850 tkr', swedish, 850_000],
    ['850tkr', swedish, 850_000],
    ['850 TSEK', swedish, 850_000],
    ['850 tusen', swedish, 850_000],
    ['1,25 mkr', swedish, 1_250_000],
    ['1,25 Mkr', english, 1_250_000],
    ['1,5 mnkr', swedish, 1_500_000],
    ['0,29 mkr', swedish, 290_000],
    ['2 miljoner', swedish, 2_000_000],
    ['1 miljon kronor', swedish, 1_000_000],
    ['1,5 milj. kr', swedish, 1_500_000],
    ['950 000:-', swedish, 950_000],
    ['950 000,-', swedish, 950_000],
    ['950 000 kr', swedish, 950_000],
    ['950 000 SEK', swedish, 950_000],
    ['SEK 950 000', swedish, 950_000],
    ['950 000 kr.', swedish, 950_000],
    // Each of these can be two things, or is no amount.
    ['150.000 kr', swedish, undefined],
    ['1.250 tkr', swedish, undefined],
    ['2 m', swedish, undefined],
    ['12 tim', swedish, undefined],
    ['kr', swedish, undefined],
    ['850 tkr till', swedish, undefined],
  ])('is read from %s', (typed, marks, is) => {
    expect(amountIn(typed, marks)).toBe(is);
  });

  it.each([
    ['850 EUR', 'SEK', undefined],
    ['850 €', 'SEK', undefined],
    ['850 kr', 'EUR', undefined],
    ['850 tkr', 'EUR', undefined],
    ['850 EUR', 'EUR', 850],
    ['1,5 MEUR', 'EUR', 1_500_000],
    ['€ 850', 'EUR', 850],
    ['850 kr', 'NOK', 850],
  ])('of %s is none in another currency than %s', (typed, currency, is) => {
    expect(amountIn(typed, swedish, currency)).toBe(is);
  });

  it.each([
    ['1250000', swedish, '1 250 000'],
    ['850 ', swedish, '850 '],
    ['850 tkr', swedish, '850 tkr'],
    ['1 2500', swedish, '12 500'],
    ['1250,', swedish, '1 250,'],
    ['1250,50', swedish, '1 250,50'],
    ['1.250', swedish, '1.250'],
    ['1250,5', english, '1250,5'],
    ['', swedish, ''],
  ])('is put in threes: %s', (typed, marks, is) => {
    expect(inThrees(typed, marks)).toBe(is);
  });
});

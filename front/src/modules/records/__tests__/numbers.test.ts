import { numberFrom, shareFrom } from '@/records/numbers';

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
  ['12 %', 12],
  ["1'000", 1000],
  ['', null],
  ['  ', null],
  // It is a hundred and fifty to some and a hundred and fifty thousand to others.
  ['150.000', undefined],
  ['12 kr', undefined],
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

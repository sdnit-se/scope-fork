import { amountFrom } from '~/areas/customers/amount';

test('an amount is read the way people write one, and what could be two is asked about', () => {
  for (const [typed, amount] of [
    ['150 000', 150_000],
    ['150000 kr', 150_000],
    ['150 000', 150_000],
    ['1 500 000,00', 1_500_000],
    ['1.500.000', 1_500_000],
    ['150 000,50', 150_000.5],
    ['0', 0],
    ['', null],
    ['  ', null],
  ] as const)
    expect(amountFrom(typed)).toBe(amount);

  for (const [typed, sorry] of [
    ['150.000', 'without points'],
    ['-100', 'cannot be negative'],
    ['−100', 'cannot be negative'],
    ['about 150', 'could not be read'],
    ['1e6', 'could not be read'],
    ['99 999 999 999 999', 'too large'],
  ])
    expect(amountFrom(typed)).toEqual({
      sorry: expect.stringContaining(sorry),
    });
});

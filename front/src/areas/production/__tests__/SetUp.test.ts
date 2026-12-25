import { meant, written } from '~/areas/production/SetUp';

it('gives back what was written, whatever a setting holds', () => {
  for (const [type, value, text] of [
    ['text', 'crm@example.test', 'crm@example.test'],
    ['number', 24, '24'],
    ['choices', ['a.example', 'b.example'], 'a.example, b.example'],
    ['data', { a: [1] }, '{"a":[1]}'],
    ['text', null, ''],
  ] as const) {
    expect(written(type, value)).toBe(text);
    expect(meant(type, text)).toEqual(value);
  }
  expect(meant('number', ' 0,1 ')).toBe(0.1);
  // Or it would be saved as nothing at all.
  expect(() => meant('number', '12 months')).toThrow();
  expect(() => meant('data', '{')).toThrow();
});

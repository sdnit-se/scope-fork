import { colourIn } from '../look.ts';

it.each([
  ['#24121A', '#24121a'],
  [' 24121a ', '#24121a'],
  ['#fc0', '#ffcc00'],
  ['#2412', undefined],
  ['blue', undefined],
  ['', undefined],
])('reads the colour %s', (typed, is) => {
  expect(colourIn(typed)).toBe(is);
});

it('takes no colour before all of its code is typed', () => {
  const typed = [...'#24121a'].map((_, at, all) => all.slice(0, at + 1).join(''));
  expect(typed.map((text) => colourIn(text, true))).toEqual([...Array(6).fill(undefined), '#24121a']);
});

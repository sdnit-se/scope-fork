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

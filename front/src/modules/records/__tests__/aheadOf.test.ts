import { field } from '@/records/__tests__/cell';
import { aheadOf } from '@/records/values';

it.each([
  ['a deal closes', field('closes', { type: 'date' }), undefined],
  ['a note was, or is planned', field('happened', { type: 'time' }), 2],
  ['somebody agreed', field('pool_consent', { type: 'date' }), 0],
  ['Scope heard of somebody', field('latest', { type: 'time', sets: false }), 2],
  ['nothing', undefined, undefined],
])('knows how far ahead it can be when %s', (_, one, months) => {
  expect(aheadOf(one)).toBe(months);
});

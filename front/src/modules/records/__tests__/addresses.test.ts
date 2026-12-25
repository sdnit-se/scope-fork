import { addressesIn } from '@/records/addresses';

it.each([
  ['asa@fjell.example', ['asa@fjell.example']],
  ['asa@fjell.example bo@fjell.example', ['asa@fjell.example', 'bo@fjell.example']],
  [
    'Åsa Lund <asa@fjell.example>; "Berg, Bo" <bo@fjell.example>,',
    ['asa@fjell.example', 'bo@fjell.example'],
  ],
  ['mailto:asa@fjell.example.', ['asa@fjell.example']],
  ['<asa@fjell.example>\nbo@fjell.example', ['asa@fjell.example', 'bo@fjell.example']],
  // Whoever sends it is told of this one.
  ['Åsa Lund, bo@fjell.example', ['Åsa Lund', 'bo@fjell.example']],
  [' ', []],
])('finds who %s is to', (text, all) => {
  expect(addressesIn(text)).toEqual(all);
});

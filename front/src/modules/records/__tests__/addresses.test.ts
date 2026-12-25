import { addressesIn } from '@/records/addresses';

it.each([
  ['asa@fjell.example', ['asa@fjell.example']],
  ['asa@fjell.example bo@fjell.example', ['asa@fjell.example', 'bo@fjell.example']],
  [
    'Åsa Lund <asa@fjell.example>; "Berg, Bo" <bo@fjell.example>,',
    ['asa@fjell.example', 'bo@fjell.example'],
  ],
  ['mailto:asa@fjell.example.', ['asa@fjell.example']],
  ['Lund, Åsa <asa@fjell.example>', ['asa@fjell.example']],
  [
    'Lund, Åsa <asa@fjell.example>; von Öberg, Bo <bo@fjell.example>, eva@fjell.example',
    ['asa@fjell.example', 'bo@fjell.example', 'eva@fjell.example'],
  ],
  ['asa@fjell.example, Bo <bo@fjell.example>', ['asa@fjell.example', 'bo@fjell.example']],
  ['Kim; Åsa <asa@fjell.example>', ['Kim', 'asa@fjell.example']],
  [
    '"Lund, Åsa, Fjell AS" <asa@fjell.example>, "Bo; Berg (Fjell, Oslo)" <bo@fjell.example>',
    ['asa@fjell.example', 'bo@fjell.example'],
  ],
  ['"Lund, Åsa" Fjell <asa@fjell.example>', ['asa@fjell.example']],
  ['<asa@fjell.example>\nbo@fjell.example', ['asa@fjell.example', 'bo@fjell.example']],
  // Whoever sends it is told of this one.
  ['Åsa Lund, bo@fjell.example', ['Åsa Lund', 'bo@fjell.example']],
  [' ', []],
])('finds who %s is to', (text, all) => {
  expect(addressesIn(text)).toEqual(all);
});

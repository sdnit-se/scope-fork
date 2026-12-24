import { plain } from '@/activities/plain';

test('a text is shown by its words, line by line, whoever wrote the marks', () => {
  expect(
    plain(
      [
        '## Called \\*Åsa\\*',
        '',
        '- [ ] **Send** the _offer_ to a_b_c',
        '> ~~Said~~ <u>no</u>',
        '1. [Boats](https://x.example/a) and ![](https://x.example/a.png)',
        'With [[record:member:7:Sven Säljare]] on 12\\. May',
        '---',
        '   ',
        '`code`',
      ].join('\n'),
    ),
  ).toEqual([
    'Called *Åsa*',
    'Send the offer to a_b_c',
    'Said no',
    'Boats and',
    'With Sven Säljare on 12. May',
    'code',
  ]);
  expect(plain(null)).toEqual([]);
  expect(
    plain(
      '**From:** a@x.example\\\n**Logged from:** Gmail\n\n---\n\nHi Kim\\\nIs it ready?\n\n---\n\nSven',
    ),
  ).toEqual(['Hi Kim', 'Is it ready?', 'Sven']);
});

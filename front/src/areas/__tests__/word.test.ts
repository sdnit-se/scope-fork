import { i18n } from '@lingui/core';
import { generateMessageId } from '@lingui/message-utils/generateMessageId';

import { learn, through, word } from '~/areas/word';
import '~/utils/i18n/dynamicActivate';

const SWEDISH = {
  'There are {many} mails (or more) in {where}.':
    'Det finns {many} mejl (eller fler) i {where}.',
  'Try again.': 'Försök igen.',
  City: 'Stad',
  'Somebody has that {field}.': 'Någon har samma {field}.',
};

it('says in Swedish what the server says, also when it has something of its own in it', () => {
  Object.keys(SWEDISH).forEach(learn);
  i18n.load(
    'sv-SE',
    Object.fromEntries(
      Object.entries(SWEDISH).map(([english, swedish]) => [
        generateMessageId(english),
        swedish,
      ]),
    ),
  );
  i18n.activate('sv-SE');
  expect(word('Yes. There are 26 mails (or more) in the harbour.')).toBe(
    'Yes. There are 26 mails (or more) in the harbour.',
  );
  expect(word('There are 26 mails (or more) in the {harbour}.')).toBe(
    'Det finns 26 mejl (eller fler) i the {harbour}.',
  );
  expect(word('Try again.')).toBe('Försök igen.');
  expect(word('Somebody has that City.')).toBe('Någon har samma Stad.');
  expect(word('Somebody has that city.')).toBe('Någon har samma stad.');
  expect(word('Somebody has that boat.')).toBe('Någon har samma boat.');
  i18n.load('en', {});
  i18n.activate('en');
  expect(word('There are 26 mails (or more) in it.')).toBe(
    'There are 26 mails (or more) in it.',
  );
});

it('says Scope for a rule that made something, and leaves the names of agents and keys as they are', () => {
  expect(
    ['review-has-its-task', 'person.erase', 'Claude', 'our site'].map(through),
  ).toEqual(['Scope', 'Scope', 'Claude', 'our site']);
});

import { i18n } from '@lingui/core';
import { generateMessageId } from '@lingui/message-utils/generateMessageId';

import '@/localization/language';
import { learn, word } from '~/areas/word';

const SWEDISH = {
  'There are {many} mails (or more) in {where}.':
    'Det finns {many} mejl (eller fler) i {where}.',
  'Try again.': 'Försök igen.',
  City: 'Stad',
  'Somebody has that {field}.': 'Någon har samma {field}.',
  '{file} is gone.': '{file} finns inte längre.',
  '{field} is secret, so the old one is gone.':
    '{field} är hemligt, så det gamla är borta.',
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
  // The first of the two fits both.
  expect(word('City is secret, so the old one is gone.')).toBe(
    'Stad är hemligt, så det gamla är borta.',
  );
  expect(word('offer.pdf is gone.')).toBe('offer.pdf finns inte längre.');
  i18n.load('en', {});
  i18n.activate('en');
  expect(word('There are 26 mails (or more) in it.')).toBe(
    'There are 26 mails (or more) in it.',
  );
});

import { i18n } from '@lingui/core';

import { speak } from '@/localization/language';

const EVENING = new Date(2026, 9, 8, 19, 0);

const reads = async (language: 'en' | 'sv-SE', computer: string) => {
  jest.spyOn(navigator, 'language', 'get').mockReturnValue(computer);
  await speak(language);

  return [
    EVENING.toLocaleDateString(i18n.locale),
    EVENING.toLocaleString(i18n.locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).replace(/\s/g, ' '),
  ];
};

afterEach(() => jest.restoreAllMocks());

it('writes English dates as the computer of the reader does', async () => {
  // With the month first, 8 October is read as 10 August in Sweden.
  expect(await reads('en', 'sv-SE')).toEqual([
    '2026-10-08',
    '8 Oct 2026, 19:00',
  ]);
  expect(await reads('en', 'sv')).toEqual(['2026-10-08', '8 Oct 2026, 19:00']);
  expect(await reads('en', 'en-US')).toEqual([
    '10/8/2026',
    'Oct 8, 2026, 7:00 PM',
  ]);
  expect(await reads('sv-SE', 'en-US')).toEqual([
    '2026-10-08',
    '8 okt. 2026 19:00',
  ]);
});

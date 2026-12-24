import { act, render, screen } from '@testing-library/react';

import { I18nActivationGate } from '@/app/components/I18nActivationGate';
import { speak } from '@/localization/language';
import { word } from '~/areas/word';

// Such as a line in a menu, which is told of nothing when the language changes.
const Line = () => <p>{word('Settings')}</p>;

it('says everything in the new language, also what looked its words up before', async () => {
  await speak('sv-SE');
  render(<I18nActivationGate>{<Line />}</I18nActivationGate>);
  expect(screen.getByText('Inställningar')).toBeVisible();

  await act(() => speak('en'));
  expect(screen.getByText('Settings')).toBeVisible();
});

it('goes by what was asked for last, when the words of the first are still on their way', async () => {
  const first = speak('sv-SE');
  await act(async () => {
    await speak('en');
    await first;
  });

  expect(document.documentElement.lang).toBe('en');
});

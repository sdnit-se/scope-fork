import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import LogMail from '../LogMail';

jest.mock('scope', () => ({
  sentence: (error: Error) => error.message,
  scope: {
    act: async () => ({
      answer: { reads: null, no_reading: 'Gmail is not connected.', to: [] },
    }),
  },
}));

const beside = (record: string) =>
  render(
    <I18nProvider i18n={i18n}>
      <MemoryRouter initialEntries={[`/mail/log/${record}`]}>
        <Routes>
          <Route path="/mail/log/:id" element={<LogMail />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  );

it('still has the mail that was pasted when somebody has looked at another page, and only beside its own record', async () => {
  const first = beside('c1');
  const box = await screen.findByLabelText('The source of the mail');
  await userEvent.click(box);
  await userEvent.paste('Subject: The boat');
  first.unmount();
  const other = beside('c2');
  expect(await screen.findByLabelText('The source of the mail')).toHaveValue('');
  other.unmount();
  beside('c1');
  expect(await screen.findByLabelText('The source of the mail')).toHaveValue(
    'Subject: The boat',
  );
});

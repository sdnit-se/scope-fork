import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { scope } from 'scope';

import LogMail from '../LogMail';

const server = {
  asked: [] as { name: string; input: unknown }[],
  reads: null as string | null,
};
const hit = {
  id: 'm1',
  thread: 't1',
  from: 'Kim',
  to: '',
  subject: 'The boat',
  begins: '',
};
const opened = {
  mails: [
    {
      mail: { id: 'm1', subject: 'The boat', to: [], cc: [], files: [] },
      direction: 'received',
    },
  ],
  found_in: 'Gmail',
  links: [
    { id: 'c1', kind: 'company', name: 'Boats', why: 'open', usual: true },
  ],
  strangers: [
    { address: 'ola@boats.test', name: 'Ola Ek', company: 'c1' },
    { address: 'eva@other.test', name: 'Eva Al', company: 'c2' },
  ],
};

jest.mock('scope', () => ({
  sentence: (error: Error) => error.message,
  scope: {
    act: async (name: string, input: unknown) => {
      server.asked.push({ name, input });

      return {
        answer: {
          'mail.begin': {
            reads: server.reads,
            no_reading: 'Gmail is not connected.',
            to: ['kim@boats.test'],
          },
          'mail.search': { hits: [hit] },
          'mail.open': opened,
          'mail.log': { kept: 1, again: 0, linked: 0, people: 2 },
        }[name],
      };
    },
  },
}));

const seen = jest.fn();
beforeEach(() => {
  server.asked = [];
  server.reads = null;
  seen.mockClear();
  Element.prototype.scrollIntoView = function (this: Element) {
    seen(this.textContent);
  };
});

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

it('makes a contact at the company that stands there, and at none when it says so', async () => {
  const user = userEvent.setup();
  server.reads = 'sven@example.test';
  beside('c1');
  await user.click(
    await screen.findByRole('button', { name: 'Pick the mail: The boat' }),
  );
  for (const [address, company] of [
    ['ola@boats.test', 'Boats'],
    ['eva@other.test', 'No company'],
  ]) {
    await user.click(
      await screen.findByLabelText(`Make a contact of ${address}`),
    );
    expect(screen.getAllByLabelText('Company').at(-1)).toHaveDisplayValue(
      company,
    );
  }
  await user.click(screen.getByRole('button', { name: 'Keep the mail' }));
  expect(server.asked.at(-1)).toMatchObject({
    name: 'mail.log',
    input: {
      people: [
        { address: 'ola@boats.test', company: 'c1' },
        { address: 'eva@other.test', company: null },
      ],
    },
  });
});

it('shows what was picked to whoever pressed far above it', async () => {
  const user = userEvent.setup();
  server.reads = 'sven@example.test';
  beside('c1');
  await user.click(
    await screen.findByRole('button', { name: 'Pick the mail: The boat' }),
  );
  await screen.findByText('The mail you picked');
  expect(seen.mock.calls).toEqual([['The mail you picked']]);
  // What they do there leaves it where it is.
  await user.dblClick(screen.getByLabelText(/^Boats/));
  expect(seen).toHaveBeenCalledTimes(1);
  // Nor would they see a no at the top.
  jest.spyOn(scope, 'act').mockRejectedValueOnce(new Error('No line.'));
  await user.click(screen.getByRole('button', { name: 'Keep the mail' }));
  await screen.findByRole('alert');
  expect(seen).toHaveBeenLastCalledWith('No line.');
});

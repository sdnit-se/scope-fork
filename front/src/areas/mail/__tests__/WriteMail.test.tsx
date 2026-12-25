import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import WriteMail from '../WriteMail';

const server = {
  asked: [] as { name: string; input: unknown; id?: string }[],
  broken: false,
  went: undefined as string | undefined,
};
const begun = {
  sends: 'sven@example.test',
  reads: 'sven@example.test',
  senders: [{ address: 'sven@example.test', name: '', usual: true }],
  to: ['kim@boats.test'],
  people: [],
  threads: [],
  unsure: [],
};
const review = {
  mail: {
    note: 'n1',
    from: 'sven@example.test',
    said: 'It is ready.',
    draft: { to: ['kim@boats.test'], cc: [], subject: 'The boat' },
  },
  seal: 'sealed',
  signed: 'yes',
  links: [
    { id: 'p1', kind: 'person', name: 'Kim', why: 'open', usual: true },
    { id: 'd1', kind: 'deal', name: 'Boats', why: 'in_mail', usual: false },
  ],
  just_sent: [],
  no_mailings: [],
  counted: 'ask',
};
const bo = { id: 'p2', kind: 'person', name: 'Bo', why: 'in_mail', usual: true };

jest.mock('scope', () => ({
  sentence: (error: Error) => error.message,
  useFind: (kind: string) =>
    kind === 'note' && server.went ? [{ id: 'n1', went: server.went }] : [],
  scope: {
    act: async (name: string, input: unknown, more?: { id: string }) => {
      server.asked.push({ name, input, id: more?.id });
      if (name === 'mail.write' && server.broken) throw new Error('No line.');

      return {
        answer: {
          'mail.begin': begun,
          'mail.review': (input as { cc?: string[] }).cc?.length
            ? { ...review, links: [...review.links, bo] }
            : review,
        }[name],
      };
    },
  },
}));
jest.mock('@/side-panel/hooks/useSidePanelMenu', () => ({
  useSidePanelMenu: () => ({ closeSidePanelMenu: jest.fn() }),
}));

const panel = () => (
  <I18nProvider i18n={i18n}>
    <MemoryRouter initialEntries={['/mail/write/p1']}>
      <Routes>
        <Route path="/mail/write/:id" element={<WriteMail />} />
      </Routes>
    </MemoryRouter>
  </I18nProvider>
);

beforeEach(() => {
  sessionStorage.clear();
  server.asked = [];
  server.went = undefined;
});

it('sends what was looked over once, also when the line breaks on the way, and says how it went', async () => {
  const user = userEvent.setup();
  const { rerender } = render(panel());

  await user.type(await screen.findByLabelText('Subject'), 'The boat');
  await user.type(screen.getByLabelText('Text'), 'It is ready.');
  expect(screen.getByLabelText('To')).toHaveValue('kim@boats.test');
  await user.click(screen.getByRole('button', { name: 'Look it over' }));
  // Nothing has gone before somebody has seen all of it.
  expect(await screen.findByRole('button', { name: 'Send now' })).toBeEnabled();
  expect(server.asked.map(({ name }) => name)).toEqual([
    'mail.begin',
    'mail.review',
  ]);
  server.broken = true;
  await user.click(screen.getByRole('button', { name: 'Send now' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No line.');
  server.broken = false;
  await user.click(screen.getByRole('button', { name: 'Send now' }));
  expect(await screen.findByText('Sending…')).toBeVisible();
  const sent = server.asked.filter(({ name }) => name === 'mail.write');

  // The same id is the same mail to the server.
  expect(sent).toHaveLength(2);
  expect(sent[1]).toEqual(sent[0]);
  expect(sent[0]).toMatchObject({ id: 'n1', input: { links: ['p1'] } });

  act(() => {
    server.went = 'unsure';
  });
  rerender(panel());
  expect(
    screen.getByText('Nobody knows whether it was sent'),
  ).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'It was not sent' }));
  expect(server.asked.at(-2)).toMatchObject({
    name: 'mail.settle',
    input: { note: 'n1', sent: false },
  });
});

it('asks whether clicks may be counted only when somebody ticks it, and keeps what was chosen', async () => {
  const user = userEvent.setup();
  render(panel());
  await user.type(await screen.findByLabelText('Subject'), 'The boat');
  await user.type(screen.getByLabelText('Text'), 'It is ready.');
  await user.click(screen.getByRole('button', { name: 'Look it over' }));
  const asks = await screen.findByRole('checkbox', { name: /^Ask whether/ });
  await user.click(screen.getByRole('checkbox', { name: /Boats/ }));
  await user.click(asks);
  expect(asks).toBeChecked();
  expect(
    server.asked
      .filter(({ name }) => name === 'mail.review')
      .map(({ input }) => (input as { asks: boolean }).asks),
  ).toEqual([false, true]);
  await user.click(screen.getByRole('button', { name: 'Send now' }));
  expect(
    server.asked.find(({ name }) => name === 'mail.write')?.input,
  ).toMatchObject({ links: ['p1', 'd1'] });
});

it('still has what is written when the panel was closed on the way, until it is sent', async () => {
  const user = userEvent.setup();
  const first = render(panel());
  await user.type(await screen.findByLabelText('Subject'), 'The boat');
  await user.type(screen.getByLabelText('Text'), 'It is ready.');
  first.unmount();
  const second = render(panel());
  expect(await screen.findByLabelText('Subject')).toHaveValue('The boat');
  expect(screen.getByLabelText('Text')).toHaveValue('It is ready.');
  await user.click(screen.getByRole('button', { name: 'Look it over' }));
  await user.click(await screen.findByRole('button', { name: 'Send now' }));
  await screen.findByText('Sending…');
  second.unmount();
  render(panel());
  expect(await screen.findByLabelText('Text')).toHaveValue('');
});

it('is told of, and not offered once more, when the page went before anybody heard that it was sent', async () => {
  const user = userEvent.setup();
  server.broken = true;
  const first = render(panel());
  await user.type(await screen.findByLabelText('Subject'), 'The boat');
  await user.type(screen.getByLabelText('Text'), 'It is ready.');
  await user.click(screen.getByRole('button', { name: 'Look it over' }));
  await user.click(await screen.findByRole('button', { name: 'Send now' }));
  await screen.findByRole('alert');
  first.unmount();
  server.broken = false;

  const second = render(panel());
  // It has not come there, so it can still be sent.
  expect(await screen.findByLabelText('Subject')).toHaveValue('The boat');
  second.unmount();
  server.went = 'sent';
  render(panel());
  expect(await screen.findByText('Sent ✓')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Write a new mail' }));
  expect(await screen.findByLabelText('Subject')).toHaveValue('');
});

it('can be changed at the first press when Gmail did not send it, also when it was handed over twice', async () => {
  const user = userEvent.setup();
  const { rerender } = render(panel());
  await user.type(await screen.findByLabelText('Subject'), 'The boat');
  await user.type(screen.getByLabelText('Text'), 'It is ready.');
  await user.click(screen.getByRole('button', { name: 'Look it over' }));
  server.broken = true;
  await user.click(await screen.findByRole('button', { name: 'Send now' }));
  await screen.findByRole('alert');
  server.broken = false;
  await user.click(screen.getByRole('button', { name: 'Send now' }));
  await screen.findByText('Sending…');
  act(() => {
    server.went = 'not_sent';
  });
  rerender(panel());
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  expect(await screen.findByLabelText('Subject')).toHaveValue('The boat');
});

it('leaves what somebody has gone on writing when the mail before it turns out to be sent', async () => {
  const user = userEvent.setup();
  const { rerender } = render(panel());
  await user.type(await screen.findByLabelText('Subject'), 'The boat');
  await user.type(screen.getByLabelText('Text'), 'It is ready.');
  await user.click(screen.getByRole('button', { name: 'Look it over' }));
  server.broken = true;
  await user.click(await screen.findByRole('button', { name: 'Send now' }));
  await screen.findByRole('alert');
  server.broken = false;
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  await user.type(screen.getByLabelText('Copy to'), 'bo@boats.test');
  act(() => {
    server.went = 'sent';
  });
  rerender(panel());
  expect(await screen.findByText('Sent ✓')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Write a new mail' }));
  expect(await screen.findByLabelText('Text')).toHaveValue('It is ready.');
  expect(screen.getByLabelText('Copy to')).toHaveValue('bo@boats.test');
  // The one that was sent is not told of again.
  expect(screen.queryByText('Sent ✓')).not.toBeInTheDocument();
});

it('keeps the mail where somebody has said, also when they mend it and look once more', async () => {
  const user = userEvent.setup();
  const first = render(panel());
  await user.type(await screen.findByLabelText('Subject'), 'The boat');
  await user.type(screen.getByLabelText('Text'), 'It is ready.');
  await user.click(screen.getByRole('button', { name: 'Look it over' }));
  await user.click(await screen.findByRole('checkbox', { name: /Kim/ }));
  await user.click(screen.getByRole('checkbox', { name: /Boats/ }));
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  // They look at something else on the way.
  first.unmount();
  render(panel());
  await user.type(await screen.findByLabelText('Copy to'), 'bo@boats.test');
  await user.click(screen.getByRole('button', { name: 'Look it over' }));
  // Somebody new in it is ticked as ever.
  expect(await screen.findByRole('checkbox', { name: /Bo Contact/ })).toBeChecked();
  await user.click(screen.getByRole('button', { name: 'Send now' }));
  expect(
    server.asked.find(({ name }) => name === 'mail.write')?.input,
  ).toMatchObject({ links: ['d1', 'p2'] });
  // The next mail begins as ever.
  await user.click(await screen.findByRole('button', { name: 'Write a new mail' }));
  await user.type(await screen.findByLabelText('Subject'), 'The oars');
  await user.type(screen.getByLabelText('Text'), 'So are they.');
  await user.click(screen.getByRole('button', { name: 'Look it over' }));
  expect(await screen.findByRole('checkbox', { name: /Kim/ })).toBeChecked();
});

import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import Consent from '../Consent';

const server = {
  asked: [] as { name: string; input: unknown; id?: string }[],
  broken: false,
  may: ['see', 'change'],
};

jest.mock('scope', () => {
  const { useEffect, useState } = jest.requireActual('react');

  return {
    sentence: (error: Error) => error.message,
    useAnswer: (ask: () => Promise<unknown>) => {
      const [answer, show] = useState();
      // oxlint-disable-next-line react/exhaustive-deps
      useEffect(() => void ask().then(show), []);
      return { answer };
    },
    scope: {
      find: async () => ({
        rows: [
          {
            id: 'p1',
            name: 'Kim',
            email: 'kim@boats.test',
            address: { id: 'a1', name: null },
          },
        ],
        rests: ['person'],
      }),
      call: async () => ({
        answers: [
          { kinds: [{ name: 'person', may: server.may }] },
          {
            rows: [
              {
                newsletters: 'no',
                measuring: 'yes',
                personal: null,
                stopped_at: '2026-05-05T00:00:00Z',
                stopped_why: 'bounced',
              },
            ],
          },
          {
            rows: [
              {
                id: 'c1',
                about: 'newsletters',
                said: 'no',
                source: 'Unsubscribe',
                told_by: 'recipient',
                happened: '2026-05-05T00:00:00Z',
                made_at: '2026-05-05T00:00:00Z',
                made_by: null,
                made_via: null,
              },
            ],
          },
          { rows: [] },
        ],
      }),
      act: async (name: string, input: unknown, how?: { id: string }) => {
        server.asked.push({ name, input, id: how?.id });
        if (server.broken) throw new Error('No line.');
        return { answer: {} };
      },
    },
  };
});

const show = () =>
  render(
    <I18nProvider i18n={i18n}>
      <MemoryRouter initialEntries={['/audience/consent/p1']}>
        <Routes>
          <Route path="/audience/consent/:id" element={<Consent />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  );

beforeEach(() => {
  server.asked = [];
  server.broken = false;
  server.may = ['see', 'change'];
});

it('writes a yes down once, also when the answer is lost and somebody presses again', async () => {
  const user = userEvent.setup();
  show();

  await user.selectOptions(await screen.findByLabelText('What they said'), 'yes');
  await user.selectOptions(screen.getByLabelText('What it concerns'), 'personal');
  await user.type(screen.getByLabelText('Where it comes from'), 'Called us');
  await user.click(screen.getByRole('button', { name: 'Just now' }));
  server.broken = true;
  await user.click(screen.getByRole('button', { name: 'Write it down' }));
  await screen.findByText('No line.');
  server.broken = false;
  await user.click(screen.getByRole('button', { name: 'Write it down' }));
  await screen.findByText('Written down');

  const [first, second, ...more] = server.asked;
  expect(more).toEqual([]);
  expect(first.input).toMatchObject({
    person: 'p1',
    email: 'kim@boats.test',
    about: 'personal',
    yes: true,
    source: 'Called us',
  });
  expect(second).toEqual(first);
  expect(first.id).toBeTruthy();
});

it('shows the proof, and lets nobody write who may not change people', async () => {
  server.may = ['see'];
  show();

  await screen.findByText('Unsubscribe');
  expect(document.body.textContent).toContain('Newsletters: has said no');
  expect(document.body.textContent).toContain(
    'Opens and clicks in mailings: has said yes',
  );
  expect(document.body.textContent).toContain('mail there has bounced');
  expect(document.body.textContent).toContain('the person themselves');
  expect(screen.getByRole('button', { name: 'Write it down' })).toBeDisabled();
});

it('still has what is written when the panel was closed on the way, until it is written down', async () => {
  const user = userEvent.setup();
  const first = show();
  await user.selectOptions(await screen.findByLabelText('What they said'), 'yes');
  await user.selectOptions(screen.getByLabelText('What it concerns'), 'personal');
  await user.type(screen.getByLabelText('Where it comes from'), 'Called us');
  first.unmount();
  const second = show();
  expect(await screen.findByLabelText('Where it comes from')).toHaveValue(
    'Called us',
  );
  await user.click(screen.getByRole('button', { name: 'Just now' }));
  await user.click(screen.getByRole('button', { name: 'Write it down' }));
  await screen.findByText('Written down');
  expect(server.asked[0].input).toMatchObject({
    about: 'personal',
    yes: true,
    source: 'Called us',
  });
  second.unmount();
  show();
  expect(await screen.findByLabelText('Where it comes from')).toHaveValue('');
});

it('begins the next one from the same call with the same answer, and not with a no', async () => {
  const user = userEvent.setup();
  const first = show();
  for (const [about, proof] of [
    ['newsletters', 'Called us'],
    ['measuring', 'Said so in the same call'],
  ]) {
    if (about === 'newsletters')
      await user.selectOptions(await screen.findByLabelText('What they said'), 'yes');
    await user.selectOptions(screen.getByLabelText('What it concerns'), about);
    await user.type(screen.getByLabelText('Where it comes from'), proof);
    await user.click(screen.getByRole('button', { name: 'Just now' }));
    await user.click(screen.getByRole('button', { name: 'Write it down' }));
    await screen.findByText('Written down');
  }
  expect(server.asked.map(({ input }) => input)).toMatchObject([
    { about: 'newsletters', yes: true, source: 'Called us' },
    { about: 'measuring', yes: true, source: 'Said so in the same call' },
  ]);

  // What stands there from the one before is there after a look at another page too.
  await user.type(screen.getByLabelText('Where it comes from'), 'And this');
  first.unmount();
  const second = show();
  expect(await screen.findByLabelText('What they said')).toHaveValue('yes');
  expect(screen.getByLabelText('What it concerns')).toHaveValue('measuring');

  // Another day it is another call.
  await user.click(screen.getByRole('button', { name: 'Just now' }));
  await user.click(screen.getByRole('button', { name: 'Write it down' }));
  await screen.findByText('Written down');
  second.unmount();
  show();
  expect(await screen.findByLabelText('What they said')).toHaveValue('no');
});

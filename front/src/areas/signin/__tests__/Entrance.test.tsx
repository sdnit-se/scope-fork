import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'jotai';
import { ToastProvider } from 'twenty-ui/components/feedback';

import { AppToaster } from '@/ui/feedback/toast/components/AppToaster';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { Entrance } from '~/areas/signin/Entrance';
import {
  type Myself,
  profileState,
  standingState,
} from '~/areas/signin/standing';

const ME = {
  id: 'nils',
  given: 'Nils',
  family: 'Ny',
  email: 'nils@example.test',
  told: null,
} as Myself;

const at = (address: string, standing: 'out' | 'waits' | 'in') => {
  window.history.replaceState(null, '', address);
  resetJotaiStore();
  jotaiStore.set(standingState.atom, standing);
  jotaiStore.set(profileState.atom, standing === 'out' ? null : ME);

  return render(
    <Provider store={jotaiStore}>
      <I18nProvider i18n={i18n}>
        <ToastProvider>
          <Entrance>
            <p>the program</p>
            <AppToaster />
          </Entrance>
        </ToastProvider>
      </I18nProvider>
    </Provider>,
  );
};

const answered = (status: number, answer: object) => {
  const fetched = jest.fn().mockResolvedValue({
    ok: status < 400,
    status,
    json: async () => answer,
  });
  global.fetch = fetched;

  return fetched;
};

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({ type: 'basic' });
  i18n.load('en', {});
  i18n.activate('en');
  // The digits ask what is on top of them, which jsdom has no word for.
  document.elementFromPoint = () => null;
});

it('asks whoever is not signed in to do that, at the page that they asked for, and says what Google said', () => {
  at('/objects/people', 'out');
  expect(screen.queryByText('the program')).toBeNull();
  expect(window.location.pathname).toBe('/objects/people');
  expect(screen.getByRole('button', { name: /Google/ })).toBeVisible();
});

it('says why somebody was not let in', () => {
  at('/welcome?sorry=You%20chose%20no%20Google%20account.', 'out');
  expect(screen.getByRole('alert')).toHaveTextContent(
    'You chose no Google account.',
  );
});

it('says nothing that somebody else has written into the address', () => {
  at('/welcome?sorry=Your%20account%20is%20locked.%20Call%20555', 'out');
  expect(screen.getByRole('alert')).toHaveTextContent(
    'That did not work. Sign in again.',
  );
});

it('asks for the code of the second factor, and says when it is wrong', async () => {
  const fetched = answered(400, {
    code: 'invalid',
    sentence: 'That code is wrong, or has been used.',
  });
  at('/welcome?step=second', 'out');
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '123456' } });
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent('That code is wrong'),
  );
  expect(fetched).toHaveBeenCalledWith(
    '/auth/second',
    expect.objectContaining({ body: '{"code":"123456"}' }),
  );
  expect(screen.getByRole('textbox')).toHaveValue('');
});

it('tells who has no role yet what they wait for, and opens when they have one', async () => {
  at('/objects/people', 'waits');
  expect(
    screen.getByText('You are signed in as nils@example.test'),
  ).toBeVisible();
  act(() => jotaiStore.set(standingState.atom, 'in'));
  await waitFor(() => expect(screen.getByText('the program')).toBeVisible());
});

it('leads whoever is in away from the pages before that, and says what those had to say', () => {
  at('/welcome?sorry=The%20link%20is%20too%20old.%20Ask%20for%20a%20new%20one.', 'in');
  expect(screen.getByText('the program')).toBeVisible();
  expect(screen.getByText('The link is too old. Ask for a new one.')).toBeVisible();
  expect(window.location.pathname).toBe('/');
});

it('leads anybody to the program itself, and to how the company treats what it knows once it has said so', async () => {
  global.fetch = jest.fn().mockResolvedValue({ type: 'opaqueredirect' });
  at('/welcome', 'out');

  expect(await screen.findByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
  expect(screen.getByRole('link', { name: 'Source code' })).toHaveAttribute(
    'href',
    expect.stringContaining('github.com'),
  );
});

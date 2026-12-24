import { type I18n, i18n, setupI18n } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { I18nProvider } from '@lingui/react';
import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type PropsWithChildren } from 'react';
import { Refused } from 'scope';
import { ToastProvider, useToast } from 'twenty-ui/components/feedback';
import { Button } from 'twenty-ui/primitives/input';

import { getToastOptionsFromError } from '@/error-handler/utils/getToastOptionsFromError';
import { AppToaster } from '@/ui/feedback/toast/components/AppToaster';

type Toast = Parameters<ReturnType<typeof useToast>['enqueueToast']>[0];

const tell = (toast: Toast, language: I18n = i18n) => {
  const { result } = renderHook(useToast, {
    wrapper: ({ children }: PropsWithChildren) => (
      <I18nProvider i18n={language}>
        <ToastProvider>
          {children}
          <AppToaster />
        </ToastProvider>
      </I18nProvider>
    ),
  });
  act(() => void result.current.enqueueToast(toast));
};

it('shows a message with what can be done about it, until somebody closes it', async () => {
  const [undo, onClose] = [jest.fn(), jest.fn()];
  tell({
    status: 'success',
    children: <strong>Saved</strong>,
    description: <a href="/objects/companies">See it</a>,
    action: <Button onClick={undo}>Undo</Button>,
    onClose,
    progress: 100,
  });

  expect(screen.getByRole('status')).toHaveTextContent('Saved');
  expect(screen.getByRole('link', { name: 'See it' })).toHaveAttribute(
    'href',
    '/objects/companies',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(undo).toHaveBeenCalledTimes(1);

  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  await waitFor(() =>
    expect(screen.queryByRole('status')).not.toBeInTheDocument(),
  );
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('says its own words in the language that somebody changes to while it shows', async () => {
  const language = setupI18n({
    locale: 'en',
    messages: {
      en: { ...i18n.messages },
      sv: {
        [msg`Success`.id]: 'Klart',
        [msg`Close`.id]: 'Stäng',
        [msg`Notifications`.id]: 'Meddelanden',
      },
    },
  });
  tell({ status: 'success', children: 'Saved', progress: 100 }, language);
  expect(screen.getByLabelText('Success')).toBeInTheDocument();

  act(() => language.activate('sv'));
  expect(screen.getByLabelText('Klart')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Stäng' })).toBeInTheDocument();
});

it('says why the server refused, in its own sentence', () => {
  const error = new Refused({
    code: 'forbidden',
    sentence: 'Your role may not change Companies.',
  });
  tell(getToastOptionsFromError({ error, progress: 100 }));

  expect(screen.getByRole('status')).toHaveTextContent(
    'Your role may not change Companies.',
  );
});

import { waitFor } from '@testing-library/react';
import { scope } from 'scope';

it('has everything on the page ask again once a press is told that nobody is signed in', async () => {
  globalThis.fetch = jest.fn((address: string) =>
    address.endsWith('/do')
      ? Promise.resolve({
          ok: false,
          status: 401,
          json: async () => ({ code: 'signed-out', sentence: 'Sign in.' }),
        })
      : new Promise(() => {}),
  ) as typeof fetch;
  const ask = jest.fn(async () => ({ rests: ['deal'] }));
  const stop = scope.watch(ask, () => {});
  await waitFor(() => expect(ask).toHaveBeenCalledTimes(1));

  await expect(scope.change([{ kind: 'deal', id: 'd1' }])).rejects.toThrow();
  await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
  stop();
});

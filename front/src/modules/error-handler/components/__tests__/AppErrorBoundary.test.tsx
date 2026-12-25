import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AppErrorBoundary } from '@/error-handler/components/AppErrorBoundary';
import { STALE_CHUNK_RELOAD_TIMESTAMP_KEY } from '@/error-handler/constants/StaleChunkReloadTimestampKey';

jest.mock('~/utils/reloadWindow', () => ({ reloadWindow: jest.fn() }));

const { reloadWindow } = jest.requireMock('~/utils/reloadWindow');
const GONE = 'Failed to fetch dynamically imported module: /assets/Page.js';

const Thrower = ({ error }: { error: Error }): never => {
  throw error;
};

const show = async (message: string) => {
  render(
    <AppErrorBoundary
      FallbackComponent={() => <div>fallback content</div>}
      resetOnLocationChange={false}
    >
      <Thrower error={new Error(message)} />
    </AppErrorBoundary>,
  );
  expect(screen.getByText('fallback content')).toBeInTheDocument();
  // Whether the server answers is known a moment later.
  await new Promise((then) => setTimeout(then));
};

beforeEach(() => {
  window.sessionStorage.clear();
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: true });
});
afterEach(() => jest.restoreAllMocks());

it('loads the page again when a release has taken its files away', async () => {
  await show(GONE);
  expect(reloadWindow).toHaveBeenCalledTimes(1);
});

it('leaves the page there when no file can be had because the line is gone', async () => {
  globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
  await show(GONE);
  expect(reloadWindow).not.toHaveBeenCalled();
  // Once there is one again, a page that misses a file is loaded at once.
  expect(window.sessionStorage).toHaveLength(0);
});

it('leads back to what is there already when the line is gone', async () => {
  globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
  let isGone = true;
  const Page = () => {
    if (isGone) throw new Error(GONE);

    return <p>the companies</p>;
  };
  render(
    <AppErrorBoundary
      FallbackComponent={({ resetErrorBoundary }) => (
        <button onClick={resetErrorBoundary}>back</button>
      )}
      resetOnLocationChange={false}
    >
      <Page />
    </AppErrorBoundary>,
  );
  isGone = false;
  await userEvent.click(screen.getByText('back'));
  expect(screen.getByText('the companies')).toBeVisible();
  expect(reloadWindow).not.toHaveBeenCalled();
});

it('does not load it again and again', async () => {
  window.sessionStorage.setItem(
    STALE_CHUNK_RELOAD_TIMESTAMP_KEY,
    Date.now().toString(),
  );
  await show(GONE);
  expect(reloadWindow).not.toHaveBeenCalled();
});

it('does not load it again when nobody can remember that it was', async () => {
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('sessionStorage access denied');
  });
  await show(GONE);
  expect(reloadWindow).not.toHaveBeenCalled();
});

it('stays where it is after any other error', async () => {
  await show('Some unrelated error');
  expect(reloadWindow).not.toHaveBeenCalled();
});

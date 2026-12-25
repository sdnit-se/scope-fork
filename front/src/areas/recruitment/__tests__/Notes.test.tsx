import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { scope } from 'scope';

import { around } from '@/records/__tests__/cell';
import Notes from '~/areas/recruitment/Notes';
import { forgetSealed, keepUnsent } from '~/areas/unsent';

afterEach(() => jest.restoreAllMocks());

it('still has the day of an older note, with what it says, after a look at another page', async () => {
  jest.spyOn(scope, 'watch').mockImplementation((() => () => {}) as never);
  const make = jest
    .spyOn(scope, 'make')
    .mockResolvedValue({ answer: {} } as never);
  const { World } = around([]);
  const show = () =>
    render(
      <Routes>
        <Route path="*" element={<Notes />} />
      </Routes>,
      { wrapper: World },
    );

  const first = show();
  await userEvent.type(await screen.findByLabelText('Ny anteckning'), 'Ringde');
  fireEvent.change(screen.getByLabelText(/^Först skriven/), {
    target: { value: '2025-03-04' },
  });
  first.unmount();

  show();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Spara anteckningen' }),
  );
  expect(make).toHaveBeenCalledWith(
    'sealed',
    expect.objectContaining({
      text: 'Ringde',
      written: '2025-03-04T00:00:00.000Z',
    }),
    expect.anything(),
  );
});

it('has the browser ask before a note that is not saved goes with the page', async () => {
  jest.spyOn(scope, 'watch').mockImplementation((() => () => {}) as never);
  jest.spyOn(scope, 'make').mockResolvedValue({ answer: {} } as never);
  const { World, store } = around([]);
  await keepUnsent(store, 'sven');
  const asks = () =>
    !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  const { unmount } = render(<Notes />, { wrapper: World });
  const box = await screen.findByLabelText('Ny anteckning');
  expect(asks()).toBe(false);

  await userEvent.type(box, 'Ringde');
  expect(asks()).toBe(true);
  await userEvent.click(
    screen.getByRole('button', { name: 'Spara anteckningen' }),
  );
  expect(asks()).toBe(false);

  // Nor is anybody asked about what somebody else has written.
  await userEvent.type(box, 'Ringde igen');
  unmount();
  expect(asks()).toBe(true);
  forgetSealed(store);
  expect(asks()).toBe(false);
});

it('takes a note of any length whole', async () => {
  jest.spyOn(scope, 'watch').mockImplementation((() => () => {}) as never);
  const { World } = around([]);
  render(<Notes />, { wrapper: World });
  const box = await screen.findByLabelText('Ny anteckning');
  await userEvent.click(box);
  await userEvent.paste('a'.repeat(30_000));
  expect((box as HTMLTextAreaElement).value).toHaveLength(30_000);
});

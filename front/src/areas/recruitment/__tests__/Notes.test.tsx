import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { scope } from 'scope';

import { around } from '@/records/__tests__/cell';
import Notes from '~/areas/recruitment/Notes';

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

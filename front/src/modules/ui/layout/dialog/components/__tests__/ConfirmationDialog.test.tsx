import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { around } from '@/records/__tests__/cell';
import { ConfirmationDialog } from '@/ui/layout/dialog/components/ConfirmationDialog';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';

const start = async (confirmationValue?: string) => {
  const done = jest.fn();
  const { World } = around([]);
  const Asks = () => {
    const { openDialog } = useDialog();
    return (
      <>
        <button onClick={() => openDialog('erase')}>Erase</button>
        <ConfirmationDialog
          dialogId="erase"
          title="Gone for good"
          subtitle="Nobody can bring it back."
          confirmButtonText="Erase it"
          confirmationValue={confirmationValue}
          onConfirmClick={done}
        />
      </>
    );
  };
  render(<Asks />, { wrapper: World });
  await userEvent.click(screen.getByText('Erase'));
  await screen.findByText('Gone for good');
  return done;
};

it.each(['Enter', ' '])('leaves everything as it was when somebody presses "%s" on Cancel', async (key) => {
  const done = await start();
  act(() => screen.getByRole('button', { name: 'Avbryt' }).focus());
  await userEvent.keyboard(key === 'Enter' ? '{Enter}' : ' ');
  await waitFor(() => expect(screen.queryByText('Gone for good')).toBeNull());
  expect(done).not.toHaveBeenCalled();
});

it('does it when somebody presses Enter on the button that says so', async () => {
  const done = await start();
  act(() => screen.getByRole('button', { name: 'Erase it' }).focus());
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(screen.queryByText('Gone for good')).toBeNull());
  expect(done).toHaveBeenCalledTimes(1);
});

it('does it when somebody has typed what is asked for and presses Enter there, and not before', async () => {
  const done = await start('yes');
  const box = await screen.findByRole('textbox');
  await userEvent.type(box, 'ye{Enter}');
  expect(done).not.toHaveBeenCalled();
  await userEvent.type(box, 's{Enter}');
  await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
});

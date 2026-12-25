import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { keepTyped } from '@/records/keepTyped';

const New = ({ takes }: { takes: Promise<void> }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('');
  const open = async () => {
    keepTyped();
    await takes;
    setIsOpen(true);
  };

  return (
    <>
      <button onClick={() => void open()}>New</button>
      <p>{name}</p>
      {isOpen && (
        <input
          autoFocus
          value={name}
          onFocus={({ target }) => target.select()}
          onChange={({ target }) => setName(target.value)}
        />
      )}
    </>
  );
};

it('puts what was typed while something new opened where its name is written', async () => {
  let opens = () => {};
  const shortcut = jest.fn();
  document.addEventListener('keydown', shortcut);
  render(<New takes={new Promise((go) => (opens = go))} />);
  await userEvent.click(screen.getByText('New'));
  await userEvent.keyboard('Rin{Backspace}n');
  opens();
  const box = await screen.findByRole('textbox');
  expect(box).toHaveValue('Rin');
  expect(shortcut).not.toHaveBeenCalled();

  await userEvent.keyboard('g kunden');
  expect(screen.getByText('Ring kunden')).toBeVisible();
  document.removeEventListener('keydown', shortcut);
});

it('goes on to the next box with a Tab that was typed ahead, and ends with Enter', async () => {
  let opens = () => {};
  const done = jest.fn();
  const Name = () => {
    const [isOpen, setIsOpen] = useState(false);

    return (
      <form
        onKeyDown={(event) => {
          if (event.key === 'Enter') done();
          if (event.key === 'Tab')
            screen.getByLabelText('Family').focus();
        }}
      >
        <button
          type="button"
          onClick={() => {
            keepTyped();
            opens = () => setIsOpen(true);
          }}
        >
          New
        </button>
        {isOpen && <input autoFocus aria-label="Given" />}
        {isOpen && <input aria-label="Family" />}
      </form>
    );
  };
  render(<Name />);
  await userEvent.click(screen.getByText('New'));
  await userEvent.keyboard('Nora{Tab}Nykund{Enter}');
  expect(done).not.toHaveBeenCalled();
  act(() => opens());
  await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  expect(screen.getByLabelText('Given')).toHaveValue('Nora');
  expect(screen.getByLabelText('Family')).toHaveValue('Nykund');
});

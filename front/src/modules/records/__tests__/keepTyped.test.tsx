import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { keepTyped } from '@/records/keepTyped';
import { oncePressed } from '@/records/oncePressed';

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

it('keeps it after a double click too', async () => {
  let opens = () => {};
  const work = async () => {
    keepTyped();
    await new Promise<void>((go) => (opens = go));
    render(<input autoFocus />);
  };
  render(<button onClick={() => void oncePressed(work)}>New</button>);
  await userEvent.dblClick(screen.getByText('New'));
  await userEvent.keyboard('Kim');
  opens();
  expect(await screen.findByRole('textbox')).toHaveValue('Kim');
});

it.each([
  ['presses something else', () => userEvent.click(document.body)],
  ['takes it back', () => userEvent.keyboard('{Escape}')],
])('puts nothing in what opens after somebody %s', async (_, leave) => {
  keepTyped();
  await userEvent.keyboard('Rin');
  await leave();
  render(<input autoFocus defaultValue="another" />);
  await userEvent.keyboard('g');
  expect(screen.getByRole('textbox')).toHaveValue('anotherg');
});

const press = (key: string, more: KeyboardEventInit = {}) =>
  act(
    () =>
      void document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, ...more }),
      ),
  );

it('keeps a letter with its accent, and what is written with AltGr', async () => {
  keepTyped();
  press('Dead', { code: 'Equal' });
  press('E', { shiftKey: true });
  press('v');
  press('@', { altKey: true, ctrlKey: true, modifierAltGraph: true });
  render(<input autoFocus />);
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('Év@'));
});

it('puts an accent that was typed before there was a box on the letter that comes after', async () => {
  keepTyped();
  await userEvent.keyboard('Ren');
  press('Dead', { code: 'Equal' });
  render(<input autoFocus />);
  const box = screen.getByRole('textbox');
  await waitFor(() => expect(box).toHaveValue('Ren'));
  press('e');
  expect(box).toHaveValue('René');
  await userEvent.keyboard('e');
  expect(box).toHaveValue('Renée');
});

it('keeps what was pasted too, with what is typed after it', async () => {
  keepTyped();
  await userEvent.paste('1.250.000 😀');
  await userEvent.keyboard(' kr');
  render(<input autoFocus />);
  await waitFor(() =>
    expect(screen.getByRole('textbox')).toHaveValue('1.250.000 😀 kr'),
  );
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

it('puts it in an editor too, with the letter that opened it', async () => {
  const written = jest.fn();
  document.execCommand = written;
  const editor = document.createElement('div');
  editor.tabIndex = 0;
  Object.defineProperty(editor, 'isContentEditable', { value: true });
  document.body.append(editor);
  keepTyped('R');
  await userEvent.keyboard('ing');
  editor.focus();
  await Promise.resolve();
  expect(written.mock.calls).toEqual([['insertText', false, 'Ring']]);
  editor.remove();
});

it('has the text that opens after the name take what was typed after it', async () => {
  const written = jest.fn();
  document.execCommand = written;
  const editor = document.createElement('div');
  editor.tabIndex = 0;
  Object.defineProperty(editor, 'isContentEditable', { value: true });
  document.body.append(editor);
  keepTyped();
  await userEvent.keyboard('Ring{Enter}Gick bra');
  const name = jest.fn();
  render(
    <input
      autoFocus
      onChange={({ target }) => name(target.value)}
      onKeyDown={({ key, currentTarget }) => {
        if (key !== 'Enter') return;
        currentTarget.blur();
        setTimeout(() => editor.focus(), 50);
      }}
    />,
  );
  await waitFor(() =>
    expect(written.mock.calls).toEqual([['insertText', false, 'Gick bra']]),
  );
  expect(name).toHaveBeenCalledWith('Ring');
  editor.remove();
});

it('goes on after it, also in a box that puts what is typed in another form', async () => {
  const Amount = () => {
    const [text, setText] = useState('');

    return (
      <input
        autoFocus
        value={text}
        onChange={({ target }) =>
          setText(
            target.value
              .replace(/\s/g, '')
              .replace(/\B(?=(\d{3})+$)/g, ' '),
          )
        }
      />
    );
  };
  keepTyped();
  await userEvent.keyboard('12345');
  render(<Amount />);
  const box = await screen.findByRole<HTMLInputElement>('textbox');
  await waitFor(() => expect(box).toHaveValue('12 345'));
  expect(box.selectionStart).toBe(6);
});

it.each([
  ['Ctrl+A', '{Control>}a{/Control}77', false],
  ['its box, which marks it', '77', true],
])('writes in place of what is marked by %s', async (_, keys, marks) => {
  const Old = () => {
    const [text, setText] = useState('62 500');

    return (
      <input
        ref={(box) => {
          if (box && document.activeElement !== box) {
            box.focus();
            if (marks) box.select();
            else box.setSelectionRange(6, 6);
          }
        }}
        value={text}
        onChange={({ target }) => setText(target.value)}
      />
    );
  };
  keepTyped();
  await userEvent.keyboard(keys);
  render(<Old />);
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('77'));
});

it('begins a new line in a text that opens later than its Enter was typed', async () => {
  keepTyped();
  await userEvent.keyboard('Wants the price{Enter}and a day');
  render(<textarea autoFocus />);
  await waitFor(() =>
    expect(screen.getByRole('textbox')).toHaveValue(
      'Wants the price\nand a day',
    ),
  );
});

it('gives what was typed for one box after the other to each of them, however late they open', async () => {
  const Row = ({ n }: { n: number }) => {
    const [isOpen, setIsOpen] = useState(n === 0);
    const [end] = useState(() => (n === 0 ? undefined : keepTyped('', true)));
    if (n > 0 && !isOpen)
      setTimeout(() => {
        setIsOpen(true);
        void end;
      }, 30 * n);

    return isOpen ? <input autoFocus aria-label={`${n}`} /> : null;
  };
  const Rows = () => {
    const [many, setMany] = useState(1);

    return (
      <div
        onKeyDown={({ key, target }) => {
          if (key !== 'Enter' || !(target instanceof HTMLElement)) return;
          target.blur();
          setMany(many + 1);
        }}
      >
        {[0, 1, 2, 3].slice(0, many).map((n) => (
          <Row key={n} n={n} />
        ))}
      </div>
    );
  };
  render(<Rows />);
  await userEvent.keyboard('one{Enter}two{Enter}three{Enter}four');
  await waitFor(() => expect(screen.getByLabelText('3')).toHaveValue('four'));
  expect(screen.getByLabelText('0')).toHaveValue('one');
  expect(screen.getByLabelText('1')).toHaveValue('two');
  expect(screen.getByLabelText('2')).toHaveValue('three');
});

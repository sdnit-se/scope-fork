import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { useMarksAll } from '@/ui/input/hooks/useMarksAll';

const Box = ({
  isOpened,
  value = '62 500',
  isOn,
}: {
  isOpened?: boolean;
  value?: string;
  isOn?: 'once';
}) => (
  <>
    <input autoFocus={isOpened} defaultValue={value} {...useMarksAll(isOn)} />
    <button>Elsewhere</button>
  </>
);
const box = () => screen.getByRole<HTMLInputElement>('textbox');
const marked = () =>
  box().value.slice(box().selectionStart ?? 0, box().selectionEnd ?? 0);
const press = (offset: number) =>
  userEvent.pointer([
    { target: box(), offset, keys: '[MouseLeft]' },
    { target: box(), offset },
  ]);

it('marks all at the press that brings the keyboard, and at the next one puts the cursor there', async () => {
  render(<Box />);
  await press(2);
  expect(marked()).toBe('62 500');
  await press(2);
  expect(marked()).toBe('');
  expect(box().selectionStart).toBe(2);
  await userEvent.click(screen.getByText('Elsewhere'));
  await press(1);
  expect(marked()).toBe('62 500');
});

it('marks all when it opens, and not when somebody comes back from another window', () => {
  render(<Box isOpened />);
  expect(marked()).toBe('62 500');
  box().setSelectionRange(6, 6);
  box().blur();
  box().focus();
  expect(marked()).toBe('');
});

it('marks all at a double press, of which the first may have opened it', async () => {
  render(<Box isOpened />);
  await userEvent.dblClick(box());
  expect(marked()).toBe('62 500');
});

it('leaves what is marked to the menu of the browser', () => {
  render(<Box isOpened />);
  // As a browser does, which user-event does not: it moves the cursor by this button too.
  fireEvent.mouseDown(box(), { button: 2 });
  expect(marked()).toBe('62 500');
});

it('marks a text when it opens, and lets a double press mark one word of it', async () => {
  render(<Box isOpened value="Kunder Syd" isOn="once" />);
  expect(marked()).toBe('Kunder Syd');
  await userEvent.pointer([
    { target: box(), offset: 8, keys: '[MouseLeft][MouseLeft]' },
  ]);
  expect(marked()).toBe('Syd');
});

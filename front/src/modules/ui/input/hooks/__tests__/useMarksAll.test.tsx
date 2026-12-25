import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { useMarksAll } from '@/ui/input/hooks/useMarksAll';

const Box = ({ isOpened }: { isOpened?: boolean }) => (
  <>
    <input autoFocus={isOpened} defaultValue="62 500" {...useMarksAll()} />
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

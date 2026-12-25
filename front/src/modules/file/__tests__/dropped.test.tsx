import { act, render, screen } from '@testing-library/react';

import { useDropped } from '@/file/dropped';

const FILE = new File(['x'], 'Avtal.txt');

/** Has files held over a place or let go there, and says whether the browser is kept from opening them in place of the page. */
const drag = (what: string, at: Element) => {
  const event = Object.assign(
    new Event(what, { bubbles: true, cancelable: true }),
    { dataTransfer: { types: ['Files'], files: [FILE], dropEffect: '' } },
  );
  act(() => void at.dispatchEvent(event));

  return event;
};

const Files = ({ take }: { take?: (files: File[]) => void }) => (
  <p>{useDropped(take) ? 'Släpp här' : 'Filer'}</p>
);

it('takes a file wherever on the page it is dropped, and lets none open in place of Scope', () => {
  const take = jest.fn();
  const { rerender } = render(<Files take={take} />);
  drag('dragenter', document.body);
  expect(screen.getByText('Släpp här')).toBeVisible();
  expect(drag('dragover', document.body).dataTransfer.dropEffect).toBe('copy');
  expect(drag('drop', document.body).defaultPrevented).toBe(true);
  expect(take).toHaveBeenCalledWith([FILE]);
  expect(screen.getByText('Filer')).toBeVisible();

  // Nobody takes it now.
  rerender(<Files />);
  const over = drag('dragover', document.body);
  expect(over.defaultPrevented).toBe(true);
  expect(over.dataTransfer.dropEffect).toBe('none');
  expect(drag('drop', document.body).defaultPrevented).toBe(true);
  expect(take).toHaveBeenCalledTimes(1);
});

it('leaves a file to the text that it is dropped in', () => {
  const take = jest.fn();
  render(<Files take={take} />);
  const text = document.body.appendChild(document.createElement('div'));
  text.addEventListener('drop', (event) => event.preventDefault());
  drag('drop', text);
  expect(take).not.toHaveBeenCalled();
});

it('says of whatever is dragged that it may fall where it has only just come to', () => {
  const event = new Event('dragenter', { bubbles: true, cancelable: true });
  document.body.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
});

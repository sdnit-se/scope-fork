import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Change, scope } from 'scope';

import { NoteBox } from '@/activities/notes/NoteBox';
import { begin } from '@/activities/words';
import { around } from '@/records/__tests__/cell';

const ME = 'c0a80101-0000-4000-8000-000000000001';
const COMPANY = 'c0a80101-0000-4000-8000-000000000002';

const start = () => {
  begin(ME);
  const heard: Change[] = [];
  jest.spyOn(scope, 'act').mockImplementation((async (
    _: string,
    { changes }: { changes: Change[] },
  ) => {
    heard.push(...changes);

    return { answer: { touched: changes.length } };
  }) as unknown as typeof scope.act);
  const { World } = around([]);
  const onNote = jest.fn();
  const show = () =>
    render(<NoteBox about={COMPANY} onNote={onNote} />, { wrapper: World });

  return { heard, onNote, show };
};

const box = () => screen.getByRole<HTMLTextAreaElement>('textbox');

afterEach(() => jest.restoreAllMocks());

test('what is typed is filed as one note about the record, and the box is ready for the next', async () => {
  const { heard, onNote, show } = start();
  const user = userEvent.setup();
  show();
  await user.click(screen.getByRole('button', { name: 'Samtal' }));
  await user.type(box(), 'Ringde Åsa');
  expect(onNote).toHaveBeenLastCalledWith(expect.any(String));
  await user.keyboard('{Control>}{Enter}{/Control}');
  await screen.findByText('Sparat ✓');
  expect(box().value).toBe('');
  expect(onNote).toHaveBeenLastCalledWith(undefined);
  expect(heard).toMatchObject([
    { kind: 'note', make: true, set: { body: 'Ringde Åsa', sort: 'call' } },
    { kind: 'about', set: { item: heard[0].id, target: COMPANY } },
  ]);
  await user.type(box(), 'Och en till');
  await user.click(screen.getByRole('button', { name: 'Spara' }));
  await screen.findByText('Sparat ✓');
  expect(heard[2]).toMatchObject({ make: true, set: { sort: 'note' } });
  expect(heard[2].id).not.toBe(heard[0].id);
});

test('whoever leaves before it is sent finds the words again', async () => {
  const { show } = start();
  const user = userEvent.setup();
  const { unmount } = show();
  await user.type(box(), 'Halvvägs');
  unmount();
  await act(() => new Promise((done) => setTimeout(done, 10)));
  show();
  expect(box().value).toBe('Halvvägs');
});

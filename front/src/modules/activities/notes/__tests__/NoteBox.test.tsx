import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Change, Refused, scope } from 'scope';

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
  const show = (about = COMPANY) =>
    render(<NoteBox about={about} onNote={onNote} />, { wrapper: World });

  return { heard, onNote, show };
};

const box = () => screen.getByRole<HTMLTextAreaElement>('textbox');

afterEach(() => jest.restoreAllMocks());

test('it says which keys save, and those are others on a Mac', () => {
  const { show } = start();
  const agent = jest.spyOn(navigator, 'userAgent', 'get');
  agent.mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
  const { unmount } = show();
  expect(screen.getByText('Ctrl ⏎ sparar')).toBeVisible();
  unmount();
  agent.mockReturnValue('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)');
  show();
  expect(screen.getByText('⌘⏎ sparar')).toBeVisible();
});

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

test('what is typed right after one is filed is the next one, also before the server has answered', async () => {
  const { heard, show } = start();
  const answers: (() => void)[] = [];
  const asks = jest.mocked(scope.act);
  const said = asks.getMockImplementation();
  asks.mockImplementation((async (...asked: Parameters<typeof scope.act>) => {
    await new Promise<void>((go) => answers.push(go));

    return said?.(...asked);
  }) as typeof scope.act);
  const user = userEvent.setup();
  show();
  await user.type(box(), 'Ringde Åsa');
  await user.keyboard('{Control>}{Enter}{/Control}Mejla Bo');
  expect(box().value).toBe('Mejla Bo');

  await waitFor(() => expect(answers).toHaveLength(1));
  answers[0]();
  await waitFor(() => expect(heard).toHaveLength(2));
  await user.click(screen.getByRole('button', { name: 'Spara' }));
  await waitFor(() => expect(answers).toHaveLength(2));
  answers[1]();
  await screen.findByText('Sparat ✓');
  expect(heard).toMatchObject([
    { kind: 'note', set: { body: 'Ringde Åsa' } },
    { kind: 'about' },
    { kind: 'note', set: { body: 'Mejla Bo' } },
    { kind: 'about' },
  ]);
});

describe('a note that does not come through while the next one is being written', () => {
  const refuse = (code: Refused['refusal']['code'], sentence: string) => {
    const act = jest.mocked(scope.act);
    let answer = () => {};
    act.mockImplementationOnce(
      () =>
        new Promise((_, no) => {
          answer = () => no(new Refused({ code, sentence }));
        }),
    );

    return () => answer();
  };
  const writeTwo = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.type(box(), 'Ringde Åsa');
    await user.keyboard('{Control>}{Enter}{/Control}Mejla Bo');
  };

  test('is sent again without a word when Scope was away for a moment', async () => {
    const { heard, show } = start();
    const answer = refuse('busy', 'Scope cannot be reached. Try again.');
    const user = userEvent.setup();
    show(crypto.randomUUID());
    await writeTwo(user);
    await waitFor(() => expect(scope.act).toHaveBeenCalled());
    await act(async () => answer());
    await waitFor(() =>
      expect(heard).toContainEqual(
        expect.objectContaining({
          kind: 'note',
          set: expect.objectContaining({ body: 'Ringde Åsa' }),
        }),
      ),
    );
    expect(screen.queryByText('Ringde Åsa')).toBeNull();
    expect(box().value).toBe('Mejla Bo');
  });

  test('is told of when it is refused', async () => {
    const { show } = start();
    const answer = refuse('forbidden', 'You may not do that.');
    const user = userEvent.setup();
    show(crypto.randomUUID());
    await writeTwo(user);
    await waitFor(() => expect(scope.act).toHaveBeenCalled());
    await act(async () => answer());
    expect(await screen.findByText('Ringde Åsa')).toBeVisible();
  });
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

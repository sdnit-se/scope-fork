import { act, render, screen, waitFor } from '@testing-library/react';
import { type Editor } from '@tiptap/core';
import { type Change, scope } from 'scope';

import { ActivityRichTextEditor } from '@/activities/components/ActivityRichTextEditor';
import { begin, wordsOf } from '@/activities/words';
import { sendFile } from '@/file/files';
import { around, field, kind } from '@/records/__tests__/cell';

jest.mock('@tiptap/react', () => ({
  ...jest.requireActual('@tiptap/react'),
  ReactNodeViewRenderer: () => () => ({}),
}));

jest.mock('@/file/files', () => ({
  ...jest.requireActual('@/file/files'),
  sendFile: jest.fn(),
}));

const ME = 'c0a80101-0000-4000-8000-000000000001';
const FILE = 'c0a80101-0000-4000-8000-000000000002';

const textOf = (...content: object[]) =>
  JSON.stringify({ type: 'doc', content, attrs: { schemaVersion: 1 } });
const line = (text: string) => ({
  type: 'paragraph',
  content: [{ type: 'text', text }],
});

/** The text of a note on its page, beside a server that keeps it. */
const open = async (blocks: string | null, onLeave?: () => void) => {
  begin(ME);
  const id = crypto.randomUUID();
  const row: Record<string, unknown> = {
    id,
    body: blocks && 'Kim',
    blocks,
    trashed_at: null,
  };
  const heard: Change[] = [];
  const again: (() => Promise<void>)[] = [];
  jest.spyOn(scope, 'act').mockImplementation((async (
    name: string,
    input: { changes?: Change[]; trashed?: boolean },
  ) => {
    if (name === 'find')
      return {
        answer: {
          rows: (input.trashed ?? false) === (row.trashed_at !== null) ? [{ ...row }] : [],
          rests: [],
        },
      };
    heard.push(...(input.changes ?? []));
    for (const one of input.changes ?? [])
      if (one.id === id) Object.assign(row, one.set);

    return { answer: { touched: 1 } };
  }) as unknown as typeof scope.act);
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    show: (answer: unknown) => void,
  ) => {
    const go = () => ask().then(show);
    again.push(go);
    void go();

    return () => void again.splice(again.indexOf(go), 1);
  }) as never);
  const { World } = around([
    kind('note', [
      field('body', { type: 'prose' }),
      field('blocks', { type: 'prose' }),
    ]),
  ]);
  const page = (
    <ActivityRichTextEditor
      activityId={id}
      activityObjectNameSingular="note"
      onLeave={onLeave}
    />
  );
  const { rerender } = render(page, { wrapper: World });
  const box = () => screen.getByRole<HTMLElement & { editor: Editor }>('textbox');
  await screen.findByRole('textbox');

  /** The page is told that the note is another one now. */
  const hear = () =>
    act(async () => {
      for (const go of [...again]) await go();
    });

  return {
    heard,
    row,
    close: () => rerender(<></>),
    openAgain: async () => {
      rerender(page);
      await screen.findByRole('textbox');
    },
    text: () => box().editor.getJSON().content,
    editor: () => box().editor,
    type: (text: string) =>
      act(() => {
        const { view } = box().editor;
        view.dispatch(view.state.tr.insertText(text));
      }),
    hear,
    trash: async (at: string | null) => {
      row.trashed_at = at;
      await hear();
      await waitFor(() => expect(box().editor.isEditable).toBe(at === null));
    },
  };
};

// jsdom has no places on the screen, which the editor asks for when it scrolls to where somebody writes.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();

afterEach(() => jest.restoreAllMocks());

it.each([
  ['a file', { type: 'file', attrs: { url: `/file/${FILE}`, name: 'offert.pdf' } }],
  ['a picture', { type: 'image', attrs: { src: `/file/${FILE}` } }],
])('goes on after %s that a text ends with when it is opened to write in', async (_, last) => {
  const { heard, editor, text, type } = await open(
    textOf(line('Se bilden'), last),
    () => {},
  );
  await waitFor(() => expect(editor().isInitialized).toBe(true));
  expect(heard).toEqual([]);
  type('Kim ringde');
  expect(text()).toMatchObject([line('Se bilden'), last, line('Kim ringde')]);
  await waitFor(() =>
    expect(heard).toMatchObject([
      { kind: 'note', set: { body: expect.stringContaining('Kim ringde') } },
    ]),
  );
});

it('still has what was written since it was opened after somebody has thrown it away and taken it back', async () => {
  const { heard, text, trash, type } = await open(null);
  type('Kim ringde');
  await waitFor(() => expect(heard).toHaveLength(1));
  await trash('2026-12-28T09:00:00Z');
  await trash(null);
  expect(text()).toMatchObject([line('Kim ringde')]);
});

it('begins from what a colleague has written since it was closed, and not from the last that was written here', async () => {
  const { heard, close, openAgain, row, type } = await open(null);
  type('Kim ringde');
  await waitFor(() => expect(wordsOf(row.id as string)?.words.sent).toBe(true));
  close();
  // For ten seconds the browser keeps what was sent, for its other tabs.
  localStorage.clear();
  Object.assign(row, { body: 'Åsa skrev', blocks: textOf(line('Åsa skrev')) });
  await openAgain();
  type('Och Kim ');
  await waitFor(() => expect(heard).toHaveLength(2));
  expect(heard[1]).toMatchObject({ from: { body: 'Åsa skrev' }, set: { body: 'Och Kim Åsa skrev' } });
});

it('never writes over what a colleague wrote in the very moment when somebody pressed a key', async () => {
  const { heard, hear, row, type } = await open(null);
  type('Kim ringde');
  await waitFor(() => expect(wordsOf(row.id as string)?.words.sent).toBe(true));
  type(' igen');
  Object.assign(row, { body: 'Åsa skrev', blocks: textOf(line('Åsa skrev')) });
  await hear();
  await waitFor(() => expect(heard).toHaveLength(2));
  // The server refuses this, and the words go into a note of their own.
  expect(heard[1]).toMatchObject({ from: { body: 'Kim ringde' }, set: { body: 'Kim ringde igen' } });
});

it('says of a file that was still on its way when the text was closed that it did not come into it', async () => {
  let arrives: (id: string) => void = () => {};
  jest.mocked(sendFile).mockReturnValue(new Promise((done) => (arrives = done)));
  const { close, editor } = await open(textOf(line('Se bilagan')));
  const sending = editor().extensionStorage.upload.onFileUpload?.(new File(['x'], 'offert.pdf'));
  close();
  // The editor is let go of a moment later.
  await new Promise((next) => setTimeout(next, 50));
  arrives(FILE);
  await sending;
  expect(await screen.findByText(/offert\.pdf var fortfarande på väg/)).toBeVisible();
});

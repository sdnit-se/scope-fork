import { act, render, screen, waitFor } from '@testing-library/react';
import { type Editor } from '@tiptap/core';
import { type Change, scope } from 'scope';

import { ActivityRichTextEditor } from '@/activities/components/ActivityRichTextEditor';
import { begin } from '@/activities/words';
import { around, field, kind } from '@/records/__tests__/cell';

jest.mock('@tiptap/react', () => ({
  ...jest.requireActual('@tiptap/react'),
  ReactNodeViewRenderer: () => () => ({}),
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
  render(
    <ActivityRichTextEditor
      activityId={id}
      activityObjectNameSingular="note"
      onLeave={onLeave}
    />,
    { wrapper: World },
  );
  const box = () => screen.getByRole<HTMLElement & { editor: Editor }>('textbox');
  await screen.findByRole('textbox');

  return {
    heard,
    text: () => box().editor.getJSON().content,
    editor: () => box().editor,
    type: (text: string) =>
      act(() => {
        const { view } = box().editor;
        view.dispatch(view.state.tr.insertText(text));
      }),
    trash: async (at: string | null) => {
      row.trashed_at = at;
      await act(async () => {
        for (const go of [...again]) await go();
      });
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

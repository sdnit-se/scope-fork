import { type Content } from '@tiptap/core';
import { Marked } from 'marked';

/** Whether a browser knows it as a tag. `<on Friday>` is something that somebody wrote. */
const isTag = (text: string) => {
  const name = /^<\/?([a-z][a-z0-9]*)[\s/>]/i.exec(text)?.[1];

  return (
    name !== undefined &&
    !(document.createElement(name) instanceof HTMLUnknownElement)
  );
};

const ours = (text: string) => (isTag(text) ? (false as const) : undefined);

/** People type plain text where Markdown is read, so a line ends where they ended it. */
const markdown = new Marked({
  breaks: true,
  tokenizer: { html: ours, tag: ours },
});

export const parseLegacyMarkdownDocument = (
  serializedDocument: string,
): Content => markdown.parse(serializedDocument, { async: false });

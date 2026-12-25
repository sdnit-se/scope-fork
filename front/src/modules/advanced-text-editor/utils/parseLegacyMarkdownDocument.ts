import { type Content } from '@tiptap/core';
import { Marked, type Tokens } from 'marked';

/** A name, and attributes that each have a value. */
const TAG =
  /^<\/?([a-z][a-z0-9]*)(?:\s+[^\s=<>]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))*\s*\/?>/i;

/** Whether it is a tag that a browser knows. `<on Friday>` and `<i morgon>` are something that somebody wrote. */
const isTag = (text: string) => {
  const name = TAG.exec(text)?.[1];

  return (
    name !== undefined &&
    !(document.createElement(name) instanceof HTMLUnknownElement)
  );
};

const ours = (text: string) => (isTag(text) ? (false as const) : undefined);

/**
 * People type plain text where Markdown is read, so a line ends where they ended it, and dashes under it make no heading of it. The editor
 * itself has always written its headings with #.
 */
const markdown = new Marked({
  breaks: true,
  tokenizer: {
    html: ours,
    tag: ours,
    lheading(src) {
      const [, above, line] = this.rules.block.lheading.exec(src) ?? [];

      // The lines above stay together, and three dashes are a line across the text after them. All else is part of the text.
      return line?.startsWith('---')
        ? (this.paragraph(above) as unknown as Tokens.Heading)
        : undefined;
    },
  },
});

export const parseLegacyMarkdownDocument = (
  serializedDocument: string,
): Content => markdown.parse(serializedDocument, { async: false });

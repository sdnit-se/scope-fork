import { t } from '@lingui/core/macro';

/** What a mail that was kept begins with: from whom, to whom, when it went and where it was found. */
const HEAD = /^\*\*From:\*\* [^]*?\n\n---\n\n/;

/** The lines of a text without its marks and without empty ones, for a place that shows only the words. */
export const plain = (body: string | null | undefined): string[] =>
  (body ?? '')
    .replace(HEAD, '')
    .split('\n')
    .map((line) =>
      line
        .trimStart()
        .replace(
          /^(#{1,6}\s+|>\s*|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+|`{3,}.*|-{3,}$)/,
          '',
        )
        .replace(/\[\[record:[^:\]]*:[^:\]]*:([^\]]*)\]\]/g, '$1')
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/(?<!\\)(\*\*|__|~~|`|<\/?u>)/g, '')
        .replace(
          /(?<![\\\p{L}\p{N}_])_([^_]+)(?<!\\)_(?![\p{L}\p{N}_])/gu,
          '$1',
        )
        // One at the end of a line only breaks it.
        .replace(/(?<!\\)\\$/, '')
        .replace(/\\([\\`*_{}[\]()<>~#|&+\-.!])/g, '$1')
        .trim(),
    )
    .filter((line) => line !== '');

/** Who wrote a mail that was kept, to whom, and what came with it, for a place that shows its words. Of any other text there is nothing. */
export const headOf = (body: string | null | undefined): string[] => {
  const head = HEAD.exec(body ?? '')?.[0] ?? '';
  const said = (name: string) =>
    plain(head.split('\n').find((line) => line.startsWith(`**${name}`)))
      .join('')
      .replace(/^[^:]*: /, '')
      // An address says nothing more where there is a name.
      .replace(/ <<[^<>]*>>/g, '')
      .replace(/<([^<>]*)>/g, '$1');
  if (head === '') return [];
  const files = said('Attachments');

  return [
    `${said('From')} → ${[said('To'), said('Cc')].filter(Boolean).join(', ')}`,
    ...(files === '' ? [] : [t`Attachments, not kept: ${files}`]),
  ];
};

/** The lines of a text without its marks and without empty ones, for a place that shows only the words. */
export const plain = (body: string | null | undefined): string[] =>
  (body ?? '')
    // From whom, to whom and when a mail that was kept went, which the place itself tells.
    .replace(/^\*\*From:\*\* [^]*?\n\n---\n\n/, '')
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

import { type Field, type Linked, type Money } from 'scope';

/** One column of a file: its heading, and what a record has there. */
type Column = {
  heading: string;
  of: (row: Record<string, unknown>) => unknown;
};

type Words = {
  /** The reader's word for one of the server's. */
  word: (english: string) => string;
  amount: string;
  currency: string;
  /** The decimal mark of the reader, or a point for other programs. */
  radix: string;
};

/** Stands before what a spreadsheet would take for a formula. Nobody sees it, and it is taken away again when the file comes back. */
const HARMLESS = '‍';

/** A number as a text that is no other number: `124.375` is a thousand times more to some, and `124.3750` is not. */
export const exactly = (number: number) =>
  String(number).replace(/^-?[1-9]\d{0,2}\.\d{3}$/, '$&0');

/** A cell as it stands in a file, whether commas or semicolons part it. */
export const cell = (value: unknown, radix = '.'): string => {
  if (value === null || value === undefined) return '';
  const text =
    typeof value === 'string'
      ? value.replace(/^(?=[=+\-@\t\r])/, HARMLESS)
      : typeof value === 'number'
        ? exactly(value).replace('.', radix)
        : JSON.stringify(value);

  return /[,;"\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** A row of a file. Where a comma stands before the decimals Excel takes semicolons between the cells, and puts all in one column without them. */
export const line = (values: unknown[], radix: string) =>
  `${values.map((value) => cell(value, radix)).join(radix === ',' ? ';' : ',')}\n`;

export const columnsOf = (fields: Field[], words: Words): Column[] => [
  { heading: 'Id', of: ({ id }) => id },
  ...fields.flatMap((field): Column[] => {
    const heading = words.word(field.words);
    const of = (row: Record<string, unknown>) => row[field.name];
    switch (field.type) {
      case 'id':
      case 'secret':
        return [];
      case 'money':
        return [
          {
            heading: `${heading} / ${words.amount}`,
            of: (row) => (of(row) as Money | null)?.amount,
          },
          {
            heading: `${heading} / ${words.currency}`,
            of: (row) => (of(row) as Money | null)?.currency,
          },
        ];
      case 'link':
      case 'any':
        return [
          {
            heading: `${heading} Id`,
            of: (row) => (of(row) as Linked | null)?.id,
          },
        ];
      case 'links':
        // The answer names the first ten of them, and says how many there are.
        return [
          {
            heading,
            of: (row) => {
              const { count = 0, first = [] } = (of(row) ?? {}) as {
                count?: number;
                first?: Linked[];
              };
              const names = first.map(({ name }) => name).join(', ');

              return count > first.length
                ? `${names} … (${count})`
                : names || null;
            },
          },
        ];
      case 'time':
        return [
          {
            heading,
            of: (row) => of(row) && new Date(of(row) as string).toISOString(),
          },
        ];
      default:
        return [{ heading, of }];
    }
  }),
];

/** A whole file. Excel reads its letters right because of the mark that it begins with. */
export const written = (
  fields: Field[],
  rows: Record<string, unknown>[],
  words: Words,
) => {
  const columns = columnsOf(fields, words);

  return [
    `﻿${line(
      columns.map(({ heading }) => heading),
      words.radix,
    )}`,
    ...rows.map((row) =>
      line(
        columns.map(({ of }) => of(row)),
        words.radix,
      ),
    ),
  ];
};

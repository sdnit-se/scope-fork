import { t } from '@lingui/core/macro';
import { type Field, type Kind, type Linked, type ManyDossier, type Money } from 'scope';

import { fieldOf, kindOf } from '@/records/kinds';
import { nameOf, type Row } from '@/records/values';
import { word } from '~/areas/word';

/** A record, with its confidential text once that has been opened. */
export type Told = Row & { opened?: string };

/** The records of one kind that have the same end, as the server gives them. */
export type Part = Omit<ManyDossier['parts'][number], 'rows'> & { rows: Told[] };

/** What an editor keeps beside the text that it shows. */
const DOUBLE = ['blocks'];

/** A value the way that somebody without Scope reads it. */
export const plain = (field: Field, value: unknown): string => {
  if (value === null || value === undefined || value === '') return '';
  switch (field.type) {
    case 'link':
    case 'any':
      return (value as Linked).name ?? '';
    case 'money':
      return `${(value as Money).amount} ${(value as Money).currency}`;
    case 'choice':
    case 'choices':
      return [value]
        .flat()
        .map((one) =>
          word(field.choices?.find(({ is }) => is === one)?.words ?? String(one)),
        )
        .join(', ');
    case 'flag':
      return word(value === true ? 'Yes' : 'No');
    case 'time':
      return new Date(String(value)).toLocaleString('sv-SE');
    case 'data':
      return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
    case 'secret':
      return '';
    default:
      return Array.isArray(value) ? value.join(', ') : String(value);
  }
};

/** What a record says, field by field, without what is empty. */
export const saidIn = (kind: Kind | undefined, row: Told) => [
  ...(kind?.fields ?? [])
    .filter(({ name, type }) => type !== 'id' && !DOUBLE.includes(name))
    .map((field) => ({ words: word(field.words), text: plain(field, row[field.name]) }))
    .filter(({ text }) => text !== ''),
  ...(row.opened ? [{ words: t`Confidential`, text: row.opened }] : []),
];

/** Whether a record is nothing but a link between others, so that it has no name and no page of its own. */
export const isLink = (kind: Kind | undefined) => kind?.label === 'id';

/** What a record is called: its name, or what it leads to beside the person, or the day that it was made. */
export const calledOf = (kind: Kind | undefined, row: Row) => {
  const label = isLink(kind)
    ? kind?.fields.find(
        ({ type, links, common }) =>
          type === 'link' && links !== 'person' && !common,
      )
    : fieldOf(kind, kind?.label ?? '');

  return (
    (!isLink(kind) && nameOf(kind, row)) ||
    (label && plain(label, row[label.name])) ||
    String(row.made_at ?? '').slice(0, 10)
  );
};

const safe = (text: string) =>
  text.replace(/[&<>"]/g, (one) => `&#${one.charCodeAt(0)};`);

/** All of it as one page that opens in any browser, for the person who asked. */
export const readable = (title: string, parts: Part[], kinds: Kind[]) =>
  `<!doctype html><html><meta charset="utf-8"><title>${safe(title)}</title><style>body{font:15px/1.5 system-ui;max-width:50rem;margin:2rem auto;padding:0 1rem}dl{display:grid;grid-template-columns:12rem 1fr;gap:.2rem 1rem;border-bottom:1px solid #ddd;padding:.6rem 0;margin:0}dt{color:#666}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>${safe(title)}</h1>${parts
    .map(({ kind: name, rows }) => {
      const kind = kindOf(kinds, name);

      return `<h2>${safe(word(kind?.words ?? name))}</h2>${rows
        .map(
          (row) =>
            `<dl>${saidIn(kind, row)
              .map(({ words, text }) => `<dt>${safe(words)}</dt><dd>${safe(text)}</dd>`)
              .join('')}</dl>`,
        )
        .join('')}`;
    })
    .join('')}</html>`;

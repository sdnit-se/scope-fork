import { type Block, type Inline, type Marks, fieldOf } from './model.ts';

export type { Block, Inline, Marks };

export type Rich = Block[];

export type Flow = 'blocks' | 'line';

export const PLAIN: Marks = { bold: false, italic: false, link: null };

const sameMarks = (left: Marks, right: Marks) => left.bold === right.bold && left.italic === right.italic && left.link === right.link;

const FIELD_IN_ADDRESS = /\{\{(?:firstName|company|title|ownerName|month|bookingLink)(?:\|[^{}]*)?\}\}/g;

const BOOKING = /^\{\{bookingLink(?:\|([^{}]*))?\}\}$/;

export function linkAddress(text: string): string | null {
  const address = text.trim();
  const booking = BOOKING.exec(address);

  if (booking) return booking[1] === undefined || booking[1] === '' || linkAddress(booking[1]) !== null ? address : null;

  const scheme = ['https://', 'http://', 'mailto:'].find((prefix) => address.slice(0, 8).toLowerCase().startsWith(prefix));

  return scheme === undefined || address.length <= scheme.length || address.length > 2000 || /[\s"<>\\{}\p{Cc}]/u.test(address.replace(FIELD_IN_ADDRESS, '')) ? null : address;
}

export function typedAddress(text: string): string | null {
  const typed = text.trim();

  if (/^(https?:|mailto:|\{\{bookingLink)/i.test(typed)) return linkAddress(typed);

  return linkAddress(`${/^[^/:]+@[^/:]+$/.test(typed) ? 'mailto:' : 'https://'}${typed}`);
}

const clean = (text: string) => text.replace(/[\n\r\t]/g, ' ').replace(/\p{Cc}/gu, '');

function tidy(inline: readonly Inline[]): Inline[] {
  const out: Inline[] = [];

  for (const one of inline) {
    if (one.t !== 'text') {
      out.push(one.t === 'field' ? { ...one, fallback: clean(one.fallback) } : one);
      continue;
    }

    const text = clean(one.text);
    const last = out.at(-1);

    if (text === '') continue;

    if (last?.t === 'text' && sameMarks(last.marks, one.marks)) out[out.length - 1] = { ...last, text: last.text + text };
    else out.push({ t: 'text', text, marks: one.marks });
  }

  return out;
}

export function normal(rich: Rich): Rich {
  const blocks = rich.map((block) => ({ list: block.list, inline: tidy(block.inline) }));

  return blocks.length === 0 ? [{ list: false, inline: [] }] : blocks;
}

export const isEmpty = (rich: Rich): boolean => rich.every((block) => block.inline.length === 0) && rich.length <= 1 && !rich[0]?.list;

type Atom = { readonly t: 'char'; readonly char: string; readonly marks: Marks } | Extract<Inline, { t: 'field' }> | { readonly t: 'break' } | { readonly t: 'cut'; readonly list: boolean };

type Atoms = { readonly first: boolean; readonly atoms: readonly Atom[] };

function toAtoms(rich: Rich): Atoms {
  const blocks = normal(rich);

  return {
    first: blocks[0]?.list ?? false,
    atoms: blocks.flatMap((block, at): Atom[] => [
      ...(at > 0 ? [{ t: 'cut', list: block.list } as const] : []),
      ...block.inline.flatMap((one): Atom[] => (one.t === 'text' ? one.text.split('').map((char) => ({ t: 'char', char, marks: one.marks })) : [one])),
    ]),
  };
}

function fromAtoms({ first, atoms }: Atoms): Rich {
  const blocks: { list: boolean; inline: Inline[] }[] = [{ list: first, inline: [] }];

  for (const atom of atoms) {
    if (atom.t === 'cut') blocks.push({ list: atom.list, inline: [] });
    else blocks.at(-1)!.inline.push(atom.t === 'char' ? { t: 'text', text: atom.char, marks: atom.marks } : atom);
  }

  return normal(blocks);
}

export const lengthOf = (rich: Rich): number => toAtoms(rich).atoms.length;

const marked = (atom: Atom): atom is Extract<Atom, { marks: Marks }> => atom.t === 'char' || atom.t === 'field';

export function marksIn(rich: Rich, start: number, end: number): Marks {
  const { atoms } = toAtoms(rich);
  const some = (start === end ? atoms.slice(Math.max(0, start - 1), start) : atoms.slice(start, end)).filter(marked);
  const link = some[0]?.marks.link ?? null;

  return { bold: some.length > 0 && some.every((atom) => atom.marks.bold), italic: some.length > 0 && some.every((atom) => atom.marks.italic), link: some.length > 0 && some.every((atom) => atom.marks.link === link) ? link : null };
}

function mapRange(rich: Rich, start: number, end: number, change: (marks: Marks) => Marks): Rich {
  const { first, atoms } = toAtoms(rich);

  return fromAtoms({ first, atoms: atoms.map((atom, at) => (at >= start && at < end && marked(atom) ? { ...atom, marks: change(atom.marks) } : atom)) });
}

export const withMarks = (rich: Rich, start: number, end: number, marks: Partial<Marks>): Rich => mapRange(rich, start, end, (had) => ({ ...had, ...marks }));

export const toggleMark = (rich: Rich, start: number, end: number, mark: 'bold' | 'italic'): Rich => withMarks(rich, start, end, { [mark]: !marksIn(rich, start, end)[mark] });

export const setLink = (rich: Rich, start: number, end: number, url: string | null): Rich => withMarks(rich, start, end, { link: url });

export function linkAround(rich: Rich, at: number): { start: number; end: number; url: string } | undefined {
  const { atoms } = toAtoms(rich);

  const urlAt = (index: number) => {
    const atom = atoms[index];

    return atom && marked(atom) ? atom.marks.link : null;
  };

  const url = urlAt(at) ?? urlAt(at - 1);

  if (url === null) return undefined;

  let start = urlAt(at) === url ? at : at - 1;
  let end = start + 1;

  while (urlAt(start - 1) === url) start -= 1;

  while (urlAt(end) === url) end += 1;

  return { start, end, url };
}

export function replace(rich: Rich, start: number, end: number, inserted: Inline[]): Rich {
  const { first, atoms } = toAtoms(rich);
  const added = toAtoms([{ list: false, inline: inserted }]).atoms;

  return fromAtoms({ first, atoms: [...atoms.slice(0, start), ...added, ...atoms.slice(end)] });
}

export function replaceWithBlocks(rich: Rich, start: number, end: number, inserted: Rich): Rich {
  const { first, atoms } = toAtoms(rich);
  const pasted = toAtoms(inserted);
  const from = blockStart(atoms, start);
  const bullet = pasted.first && from === start && (atoms[end] === undefined || atoms[end].t === 'cut');
  const kinds = bullet && from > 0 ? atoms.with(from - 1, { t: 'cut', list: true }) : atoms;

  return fromAtoms({ first: first || (bullet && from === 0), atoms: [...kinds.slice(0, start), ...pasted.atoms, ...kinds.slice(end)] });
}

const blockStart = (atoms: readonly Atom[], at: number): number => {
  let start = at;

  while (start > 0 && atoms[start - 1]?.t !== 'cut') start -= 1;

  return start;
};

const listAt = ({ first, atoms }: Atoms, at: number): boolean => {
  const cut = atoms[blockStart(atoms, at) - 1];

  return cut?.t === 'cut' ? cut.list : first;
};

export function split(rich: Rich, start: number, end: number) {
  const all = toAtoms(rich);
  const { first, atoms } = all;
  const from = blockStart(atoms, start);
  const list = listAt(all, start);
  const empty = start === end && from === start && (atoms[start] === undefined || atoms[start].t === 'cut');

  if (list && empty) {
    const cut = from - 1;

    return { rich: fromAtoms(cut < 0 ? { first: false, atoms } : { first, atoms: atoms.with(cut, { t: 'cut', list: false }) }), caret: start };
  }

  return { rich: fromAtoms({ first, atoms: [...atoms.slice(0, start), { t: 'cut', list }, ...atoms.slice(end)] }), caret: start + 1 };
}

export function toggleList(rich: Rich, start: number, end: number): Rich {
  const blocks = normal(rich);
  const { atoms } = toAtoms(blocks);
  const blockAt = (at: number) => atoms.slice(0, at).filter((atom) => atom.t === 'cut').length;
  const from = blockAt(start);
  const to = blockAt(Math.max(start, end));
  const on = !blocks.slice(from, to + 1).every((block) => block.list);

  return blocks.map((block, at) => (at >= from && at <= to ? { ...block, list: on } : block));
}

export function changeField(rich: Rich, at: number, fallback: string | undefined): Rich {
  const { first, atoms } = toAtoms(rich);
  const atom = atoms[at];

  if (atom?.t !== 'field') return rich;

  return fromAtoms({ first, atoms: fallback === undefined ? atoms.toSpliced(at, 1) : atoms.with(at, { ...atom, fallback }) });
}

export const wordsOf = (rich: Rich): string => rich.map((block) => block.inline.map((one) => (one.t === 'text' ? one.text : one.t === 'field' ? (fieldOf(one.field)?.name ?? one.field) : '\n')).join('')).join('\n');

export type Held = { readonly kind: 'plain' | 'line' | 'blocks'; readonly rich: Rich; readonly keep: (rich: Rich) => string | Inline[] | Block[] };

export const plainText = (words: string | null | undefined): Held => ({ kind: 'plain', rich: normal([{ list: false, inline: [{ t: 'text', text: words ?? '', marks: PLAIN }] }]), keep: (rich) => wordsOf(rich).replace(/\s*\n\s*/g, ' ') });

export const lineText = (runs: Inline[] | undefined): Held => ({ kind: 'line', rich: normal([{ list: false, inline: runs ?? [] }]), keep: (rich) => rich[0]?.inline ?? [] });

export const bodyText = (blocks: Block[] | undefined): Held => ({ kind: 'blocks', rich: normal(blocks ?? []), keep: (rich) => (isEmpty(rich) ? [] : rich) });

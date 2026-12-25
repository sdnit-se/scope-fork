import { t } from '../lib/text.ts';
import { KINDS, newPart } from './kinds.ts';
import { type Column, type DesignContent, type Doc, type Look, type Part, type Role, SECTION_NAMES, type Section, column, limits, newId, section } from './model.ts';

export type Selection = { layer: 'page' } | { layer: 'section'; section: string; part?: string } | { layer: 'part'; section: string; part: string };

export type Target =
  | { at: 'section'; index: number }
  | { at: 'side'; section: string; column: number }
  | { at: 'in'; section: string; column: number; index: number };

export type Found = { section: Section; column: Column; part: Part; si: number; ci: number; pi: number };

export const lookOf = (doc: Doc): Look => (doc.kind === 'email' ? doc.look : doc.content);

export const bodyOf = (doc: Doc): Section[] => (doc.kind === 'email' ? doc.content.sections : doc.content.starter);

const withBody = (doc: Doc, body: Section[]): Doc => (doc.kind === 'email' ? { ...doc, content: { ...doc.content, sections: body } } : { ...doc, content: { ...doc.content, starter: body } });

export function sectionsOf(doc: Doc): Section[] {
  const look = lookOf(doc);

  return [...(look.header ? [look.header] : []), ...bodyOf(doc), look.footer];
}

/** Whether somebody who gets the mail can press a button or a film in it, and nothing happens. */
export const pressedInVain = (doc: Doc): boolean => sectionsOf(doc).some(({ cols }) => cols.some(({ parts }) => parts.some((part) => ((part.type === 'button' && part.label) || (part.type === 'video' && part.src)) && !part.link)));

export function roleOf(doc: Doc, id: string): Role {
  const look = lookOf(doc);

  return look.header?.id === id ? 'header' : look.footer.id === id ? 'footer' : 'body';
}

export const sectionName = (doc: Doc, id: string): string => SECTION_NAMES[roleOf(doc, id)];

export function locate(doc: Doc, id: string): Found | undefined {
  for (const [si, found] of sectionsOf(doc).entries()) {
    for (const [ci, col] of found.cols.entries()) {
      const pi = col.parts.findIndex((part) => part.id === id);

      if (pi >= 0) return { section: found, column: col, part: col.parts[pi]!, si, ci, pi };
    }
  }

  return undefined;
}

export const sectionOf = (doc: Doc, id: string): Section | undefined => sectionsOf(doc).find((candidate) => candidate.id === id);

export const fixed = (doc: Doc, id: string): boolean => doc.kind === 'email' && roleOf(doc, id) !== 'body';

export function bodyRange(doc: Doc) {
  const from = lookOf(doc).header ? 1 : 0;

  return { from, to: from + bodyOf(doc).length };
}

export function settle(doc: Doc, selection: Selection): Selection {
  if (selection.layer === 'page') return selection;

  const part = selection.part === undefined ? undefined : locate(doc, selection.part);

  if (selection.layer === 'part') {
    if (part) return { layer: 'part', section: part.section.id, part: part.part.id };

    return sectionOf(doc, selection.section) ? { layer: 'section', section: selection.section } : { layer: 'page' };
  }

  if (!sectionOf(doc, selection.section)) return { layer: 'page' };

  return part && part.section.id === selection.section ? selection : { layer: 'section', section: selection.section };
}

function replaceSection(doc: Doc, next: Section): Doc {
  const role = roleOf(doc, next.id);

  if (role === 'body') return withBody(doc, bodyOf(doc).map((candidate) => (candidate.id === next.id ? next : candidate)));

  return doc.kind === 'design' ? { ...doc, content: { ...doc.content, [role]: next } } : doc;
}

export function fresh(original: Section): Section {
  return { ...structuredClone(original), id: newId(), cols: original.cols.map((col) => ({ id: newId(), share: col.share, parts: col.parts.map((part) => ({ ...structuredClone(part), id: newId() })) })) };
}

const averageShare = (cols: readonly Column[]): number => Math.max(1, Math.round(cols.reduce((all, col) => all + col.share, 0) / Math.max(1, cols.length)));

function without(doc: Doc, id: string): Doc {
  const found = locate(doc, id);

  if (!found) return doc;

  const parts = found.column.parts.filter((part) => part.id !== id);

  if (parts.length > 0) return replaceSection(doc, { ...found.section, cols: found.section.cols.map((col) => (col === found.column ? { ...col, parts } : col)) });

  if (found.section.cols.length > 1) return replaceSection(doc, { ...found.section, cols: found.section.cols.filter((col) => col !== found.column) });

  return roleOf(doc, found.section.id) === 'body' ? withBody(doc, bodyOf(doc).filter((candidate) => candidate !== found.section)) : replaceSection(doc, { ...found.section, cols: [{ ...found.column, parts }] });
}

const stays = (part: Part): boolean => part.type === 'footer';

export function placePart(doc: Doc, part: Part, target: Target): Doc {
  const moving = locate(doc, part.id);

  if (moving && (fixed(doc, moving.section.id) || stays(part))) return doc;

  if (target.at === 'section') {
    const alone = moving !== undefined && roleOf(doc, moving.section.id) === 'body' && moving.section.cols.length === 1 && moving.column.parts.length === 1;

    if (alone && (target.index === moving.si || target.index === moving.si + 1)) return doc;

    const before = sectionsOf(doc)[target.index];
    const rest = without(doc, part.id);
    const at = before ? sectionsOf(rest).findIndex((candidate) => candidate.id === before.id) : -1;

    return placeSection(rest, section([column(part)]), at < 0 ? sectionsOf(rest).length : at);
  }

  const into = sectionOf(doc, target.section);

  if (!into || fixed(doc, into.id)) return doc;

  if (target.at === 'side') {
    if (into.cols.length >= limits.Columns.max) return doc;

    const alone = moving !== undefined && moving.section === into && moving.column.parts.length === 1;

    if (alone && (target.column === moving.ci || target.column === moving.ci + 1)) return doc;

    const rest = without(doc, part.id);
    const host = sectionOf(rest, into.id);

    if (!host) return doc;

    const at = Math.min(host.cols.length, alone && target.column > moving.ci ? target.column - 1 : target.column);

    return replaceSection(rest, { ...host, cols: host.cols.toSpliced(at, 0, { ...column(part), share: averageShare(host.cols) }) });
  }

  const col = into.cols[target.column];

  if (!col) return doc;

  const before = col.parts[target.index];

  if (moving && moving.column === col && (before === moving.part || col.parts[moving.pi + 1] === before)) return doc;

  const rest = moving ? without(doc, part.id) : doc;
  const host = sectionOf(rest, into.id);
  const home = host?.cols.find((each) => each.id === col.id);

  if (!host || !home) return doc;

  const at = before ? home.parts.findIndex((one) => one.id === before.id) : home.parts.length;

  return replaceSection(rest, { ...host, cols: host.cols.map((each) => (each === home ? { ...home, parts: home.parts.toSpliced(at < 0 ? home.parts.length : at, 0, part) } : each)) });
}

export function placeSection(doc: Doc, made: Section, index: number): Doc {
  const all = sectionsOf(doc);
  const before = all[index];
  const from = all.findIndex((candidate) => candidate.id === made.id);

  if (from >= 0 && (before?.id === made.id || all[from + 1] === before)) return doc;

  const body = bodyOf(doc).filter((candidate) => candidate.id !== made.id);
  const wanted = before ? body.findIndex((candidate) => candidate.id === before.id) : -1;
  const at = wanted >= 0 ? wanted : before && roleOf(doc, before.id) === 'header' ? 0 : body.length;

  return withBody(doc, body.toSpliced(at, 0, made));
}

export function removePart(doc: Doc, id: string): Doc {
  const found = locate(doc, id);

  return !found || fixed(doc, found.section.id) || stays(found.part) ? doc : without(doc, id);
}

export function removeSection(doc: Doc, id: string): Doc {
  if (!sectionOf(doc, id)) return doc;

  const role = roleOf(doc, id);

  if (role === 'body') return withBody(doc, bodyOf(doc).filter((candidate) => candidate.id !== id));

  return doc.kind === 'design' && role === 'header' ? { ...doc, content: { ...doc.content, header: null } } : doc;
}

export function duplicatePart(doc: Doc, id: string): { doc: Doc; id: string } | undefined {
  const found = locate(doc, id);

  if (!found || fixed(doc, found.section.id) || stays(found.part)) return undefined;

  const copy = { ...structuredClone(found.part), id: newId() };

  return { doc: placePart(doc, copy, { at: 'in', section: found.section.id, column: found.ci, index: found.pi + 1 }), id: copy.id };
}

export function duplicateSection(doc: Doc, id: string): { doc: Doc; id: string } | undefined {
  const body = bodyOf(doc);
  const at = body.findIndex((candidate) => candidate.id === id);
  const found = body[at];

  if (!found) return undefined;

  const copy = fresh(found);

  return { doc: withBody(doc, body.toSpliced(at + 1, 0, copy)), id: copy.id };
}

export function setColumns(doc: Doc, id: string, count: number): Doc {
  const found = sectionOf(doc, id);
  const wanted = Math.max(limits.Columns.min, Math.min(limits.Columns.max, Math.round(count)));

  if (!found || fixed(doc, found.id) || found.cols.length === wanted) return doc;

  const kept = found.cols.slice(0, wanted);
  const taken = found.cols.slice(wanted).flatMap((col) => col.parts);
  const cols = [...kept.map((col, at) => (at === wanted - 1 && taken.length > 0 ? { ...col, parts: [...col.parts, ...taken] } : col)), ...Array.from({ length: wanted - kept.length }, () => column())];

  return replaceSection(doc, { ...found, cols: cols.map((col) => ({ ...col, share: limits.Share.usual })) });
}

export const sharesOf = (part: Section): number[] => part.cols.map((col) => col.share);

export function setRatio(doc: Doc, id: string, ratio: readonly number[]): Doc {
  const found = sectionOf(doc, id);
  const total = ratio.reduce((all, one) => all + one, 0);

  if (!found || fixed(doc, found.id) || ratio.length !== found.cols.length || total <= 0) return doc;

  return replaceSection(doc, { ...found, cols: found.cols.map((col, at) => ({ ...col, share: Math.max(limits.Share.min, Math.round(((ratio[at] ?? 0) / total) * limits.Share.max)) })) });
}

export const TWELFTHS = limits.Share.max / limits.Share.usual;

export function ratioWithLineAt(ratio: readonly number[], line: number, share: number): number[] {
  const total = ratio.reduce((all, one) => all + one, 0);
  const twelfths = ratio.map((one) => (one / total) * TWELFTHS);
  const left = twelfths.slice(0, line - 1).reduce((all, one) => all + one, 0);
  const right = left + (twelfths[line - 1] ?? 0) + (twelfths[line] ?? 0);
  const at = Math.max(Math.ceil(left) + 1, Math.min(Math.floor(right) - 1, Math.round(share * TWELFTHS)));
  const rounded = (value: number) => Math.round(value * 100) / 100;

  return twelfths.map((one, index) => rounded(index === line - 1 ? at - left : index === line ? right - at : one));
}

export const percentages = (ratio: readonly number[]): number[] => {
  const total = ratio.reduce((all, one) => all + one, 0);

  return ratio.map((one) => Math.round((one / total) * 100));
};

export function patchPart(doc: Doc, next: Part): Doc {
  const found = locate(doc, next.id);

  if (!found || fixed(doc, found.section.id)) return doc;

  return replaceSection(doc, { ...found.section, cols: found.section.cols.map((col) => (col === found.column ? { ...col, parts: col.parts.map((part) => (part === found.part ? next : part)) } : col)) });
}

export const patchSection = (doc: Doc, next: Section): Doc => (!sectionOf(doc, next.id) || fixed(doc, next.id) ? doc : replaceSection(doc, next));

export const patchPage = (doc: Doc, next: Look['page']): Doc => (doc.kind === 'design' ? { ...doc, content: { ...doc.content, page: next } } : doc);

export const withHeader = (doc: Doc, logo: Part = newPart('logo')): Doc => (doc.kind !== 'design' || doc.content.header ? doc : { ...doc, content: { ...doc.content, header: section([column(logo)], { pt: 22, pb: 18 }) } });

export function withBox(part: Part, values: NonNullable<Extract<Part, { type: 'heading' }>['box']>): Part {
  return part.type === 'spacer' ? part : { ...part, box: { ...part.box, ...values } };
}

export function unset<Value extends object>(value: Value, keys: readonly string[]): Value {
  const copy = { ...value };

  for (const key of keys) Reflect.deleteProperty(copy, key);

  return copy;
}

export type Move = { key: string; words: string; apply: (doc: Doc) => Doc };

export function movesOf(doc: Doc, selection: Selection): Move[] {
  if (selection.layer === 'page') return [];

  if (selection.layer === 'section') {
    const all = sectionsOf(doc);
    const at = all.findIndex((candidate) => candidate.id === selection.section);
    const found = all[at];
    const range = bodyRange(doc);

    if (!found || roleOf(doc, found.id) !== 'body') return [];

    return [
      ...(at > range.from ? [{ key: 'up', words: t('Up'), apply: (now: Doc) => placeSection(now, found, at - 1) }] : []),
      ...(at < range.to - 1 ? [{ key: 'down', words: t('Down'), apply: (now: Doc) => placeSection(now, found, at + 2) }] : []),
    ];
  }

  const found = locate(doc, selection.part);

  if (!found || fixed(doc, found.section.id) || stays(found.part)) return [];

  const { section: home, column: col, part, si, ci, pi } = found;
  const inColumn = (index: number): Target => ({ at: 'in', section: home.id, column: ci, index });
  const moves: Move[] = [];
  const add = (key: string, words: string, target: Target) => moves.push({ key, words, apply: (now) => placePart(now, part, target) });

  if (pi > 0) add('up', t('Up'), inColumn(pi - 1));

  if (pi < col.parts.length - 1) add('down', t('Down'), inColumn(pi + 2));

  if (ci > 0) add('left', t('To the column on the left'), { at: 'in', section: home.id, column: ci - 1, index: home.cols[ci - 1]?.parts.length ?? 0 });

  if (ci < home.cols.length - 1) add('right', t('To the column on the right'), { at: 'in', section: home.id, column: ci + 1, index: home.cols[ci + 1]?.parts.length ?? 0 });

  if (home.cols.length < limits.Columns.max && col.parts.length > 1) add('beside', t('To a new column beside it'), { at: 'side', section: home.id, column: ci + 1 });

  if (roleOf(doc, home.id) === 'body' && (home.cols.length > 1 || col.parts.length > 1)) {
    add('above', t('To a section of its own above'), { at: 'section', index: si });
    add('below', t('To a section of its own below'), { at: 'section', index: si + 1 });
  }

  return moves;
}

export function wordless(original: Section): Section {
  const copy = fresh(original);

  return { ...copy, cols: copy.cols.map((col) => ({ ...col, parts: col.parts.map((part) => unset(part, KINDS[part.type].words)) })) };
}

export function designFrom(doc: Doc): DesignContent {
  const look = lookOf(doc);

  return { page: look.page, header: look.header ? fresh(look.header) : null, footer: fresh(look.footer), starter: bodyOf(doc).map(wordless) };
}

export type Held = { ok: true; doc: Doc } | { ok: false; why: string };

export function held(doc: Doc): Held {
  const parts = bodyOf(doc).flatMap((one) => one.cols.flatMap((col) => col.parts));
  const logo = doc.kind === 'design' ? parts.find((part) => part.type === 'logo') : undefined;

  if (logo) {
    const rest = without(doc, logo.id);
    const header = lookOf(rest).header;

    return held(header ? replaceSection(rest, { ...header, cols: header.cols.map((col, at) => (at === 0 ? { ...col, parts: [...col.parts, logo] } : col)) }) : withHeader(rest, logo));
  }

  if (parts.some((part) => part.type === 'logo' || part.type === 'footer')) return { ok: false, why: t("The logo and footer text are only in the design's header and footer.") };

  const words = (part: Part) => {
    const keys: readonly string[] = KINDS[part.type].words;

    return Object.entries(part).some(([key, value]) => keys.includes(key) && value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0));
  };

  return doc.kind === 'design' && parts.some(words) ? { ok: false, why: t("A design's sections have no words, pictures or links of their own, they are added in each email.") } : { ok: true, doc };
}

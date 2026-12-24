import { t } from '../lib/text.ts';
import { type Target, bodyRange, fixed, sectionsOf } from './document.ts';
import { type Doc, limits } from './model.ts';

export type Rect = { x: number; y: number; w: number; h: number };

export type Measured = {
  main: Rect;
  sections: { id: string; rect: Rect; cols: { rect: Rect; parts: { id: string; rect: Rect }[] }[] }[];
};

export type Mark = { kind: 'line'; x: number; y: number; w: number; label?: string } | { kind: 'bar'; x: number; y: number; h: number; label: string } | { kind: 'box'; rect: Rect };

export type Landing = { target: Target; mark: Mark };

const EDGE = 12;

const clamp = (least: number, value: number, most: number) => Math.max(least, Math.min(value, most));

const NEW_SECTION = t('New section');

const NEW_COLUMN = t('New column');

export function landingFor(doc: Doc, measured: Measured, carries: 'part' | 'section', x: number, y: number, mobile: boolean): Landing | undefined {
  const { from, to } = bodyRange(doc);
  const { main, sections } = measured;
  const body = sections.slice(from, to);
  const first = body[0];
  const last = body.at(-1);

  if (!first || !last) return { target: { at: 'section', index: from }, mark: { kind: 'box', rect: main } };

  const between = (index: number): Landing => {
    const next = sections[index];

    return { target: { at: 'section', index }, mark: { kind: 'line', x: main.x, y: index >= to || !next ? last.rect.y + last.rect.h : next.rect.y, w: main.w, label: NEW_SECTION } };
  };

  const at = sections.findIndex((each) => y >= each.rect.y && y < each.rect.y + each.rect.h);
  const under = sections[at];
  const section = sectionsOf(doc)[at];

  if (!under || !section) return between(y < first.rect.y ? from : to);

  const own = at >= from && at < to;

  if (!own && (carries === 'section' || fixed(doc, section.id))) return between(at < from ? from : to);

  if (carries === 'section') return between(y < under.rect.y + under.rect.h / 2 ? at : at + 1);

  const edge = Math.min(EDGE, under.rect.h / 4);

  if (own && y < under.rect.y + edge) return between(at);

  if (own && y > under.rect.y + under.rect.h - edge) return between(at + 1);

  const found = under.cols.findIndex((col) => (mobile ? y < col.rect.y + col.rect.h : x < col.rect.x + col.rect.w));
  const ci = found < 0 ? under.cols.length - 1 : found;
  const col = under.cols[ci];

  if (!col) return undefined;

  if (col.parts.length === 0) return { target: { at: 'in', section: section.id, column: ci, index: 0 }, mark: { kind: 'box', rect: col.rect } };

  if (under.cols.length < limits.Columns.max && !mobile) {
    const zone = clamp(26, col.rect.w * 0.2, 60);
    const side = x < col.rect.x + zone ? ci : x > col.rect.x + col.rect.w - zone ? ci + 1 : -1;

    if (side >= 0) {
      const top = Math.min(...under.cols.map((each) => each.rect.y));
      const bottom = Math.max(...under.cols.map((each) => each.rect.y + each.rect.h));
      const before = under.cols[side - 1];
      const after = under.cols[side];
      const line = !before && after ? Math.max(under.rect.x + 6, after.rect.x - 10) : before && !after ? Math.min(under.rect.x + under.rect.w - 6, before.rect.x + before.rect.w + 10) : before && after ? (before.rect.x + before.rect.w + after.rect.x) / 2 : col.rect.x;

      return { target: { at: 'side', section: section.id, column: side }, mark: { kind: 'bar', x: line, y: top, h: bottom - top, label: NEW_COLUMN } };
    }
  }

  const hit = col.parts.findIndex((part) => y < part.rect.y + part.rect.h);
  const pi = hit < 0 ? col.parts.length - 1 : hit;
  const part = col.parts[pi];

  if (!part) return undefined;

  const above = y < part.rect.y + part.rect.h / 2;

  return { target: { at: 'in', section: section.id, column: ci, index: above ? pi : pi + 1 }, mark: { kind: 'line', x: col.rect.x, y: above ? part.rect.y : part.rect.y + part.rect.h, w: col.rect.w } };
}

export function measure(email: HTMLElement, origin: DOMRect): Measured | undefined {
  const rect = (element: Element): Rect => {
    const box = element.getBoundingClientRect();

    return { x: box.left - origin.left, y: box.top - origin.top, w: box.width, h: box.height };
  };

  const main = email.querySelector('.em-main');

  if (!main) return undefined;

  return {
    main: rect(main),
    sections: Array.from(email.querySelectorAll<HTMLElement>('.em-sec'), (section) => ({
      id: section.dataset.sec ?? '',
      rect: rect(section),
      cols: Array.from(section.querySelectorAll<HTMLElement>('.em-col'), (col) => ({ rect: rect(col), parts: Array.from(col.querySelectorAll<HTMLElement>(':scope > .em-part'), (part) => ({ id: part.dataset.part ?? '', rect: rect(part) })) })),
    })),
  };
}

export const REST = { within: 8, for: 90 } as const;

export const sameTarget = (left: Target | undefined, right: Target | undefined): boolean => JSON.stringify(left) === JSON.stringify(right);

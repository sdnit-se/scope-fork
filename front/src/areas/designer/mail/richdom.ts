import { fieldOf } from './model.ts';
import { type Block, type Inline, type Marks, PLAIN, type Rich, type Flow, linkAddress, normal } from './richtext.ts';

const FILLER = 'data-filler';

const PASTED_STYLE = 'data-pasted-style';

const SKIPPED = new Set(['SCRIPT', 'STYLE', 'HEAD', 'META', 'TITLE', 'LINK', 'TEMPLATE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'SVG', 'IMG', 'XML']);

const BLOCKS = new Set(['P', 'DIV', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'TR', 'PRE', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER']);

const isElement = (node: Node): node is HTMLElement => node.nodeType === Node.ELEMENT_NODE;

const isField = (node: Node): boolean => isElement(node) && node.hasAttribute('data-field');

const isFiller = (node: Node): boolean => isElement(node) && node.tagName === 'BR' && node.hasAttribute(FILLER);

function wrapped(document: Document, node: Node, marks: Marks): Node {
  let out = node;

  for (const [on, tag] of [[marks.italic, 'i'], [marks.bold, 'b'], [marks.link !== null, 'a']] as const) {
    if (!on) continue;

    const wrapper = document.createElement(tag);

    if (tag === 'a' && marks.link !== null) wrapper.setAttribute('href', marks.link);

    wrapper.append(out);
    out = wrapper;
  }

  return out;
}

function inlineNodes(document: Document, inline: readonly Inline[]): Node[] {
  const nodes = inline.map((one): Node => {
    if (one.t === 'break') return document.createElement('br');

    if (one.t === 'text') return wrapped(document, document.createTextNode(one.text), one.marks);

    const chip = document.createElement('span');

    chip.className = 'em-field';
    chip.contentEditable = 'false';
    chip.setAttribute('data-field', one.field);
    chip.setAttribute('data-fallback', one.fallback);
    chip.textContent = fieldOf(one.field)?.name ?? one.field;

    return wrapped(document, chip, one.marks);
  });

  if (inline.length === 0 || inline.at(-1)?.t === 'break') {
    const filler = document.createElement('br');

    filler.setAttribute(FILLER, '');
    nodes.push(filler);
  }

  return nodes;
}

export function render(root: HTMLElement, rich: Rich, flow: Flow): void {
  const document = root.ownerDocument;
  const blocks = normal(rich);
  const empty = blocks.length === 1 && blocks[0]?.inline.length === 0 && !blocks[0].list;

  root.toggleAttribute('data-empty', empty);

  if (flow === 'line') {
    root.replaceChildren(...(empty ? [] : inlineNodes(document, blocks.flatMap((block) => block.inline))));

    return;
  }

  const out: Node[] = [];
  let list: HTMLUListElement | undefined;

  for (const block of blocks) {
    const element = document.createElement(block.list ? 'li' : 'p');

    element.append(...inlineNodes(document, block.inline));

    if (!block.list) {
      list = undefined;
      out.push(element);
    } else {
      if (!list) out.push((list = document.createElement('ul')));

      list.append(element);
    }
  }

  root.replaceChildren(...out);
}

function marksOf(node: HTMLElement, inherited: Marks): Marks {
  let { bold, italic, link } = inherited;
  const tag = node.tagName;

  if (tag === 'B' || tag === 'STRONG') bold = true;

  if (tag === 'I' || tag === 'EM') italic = true;

  if (tag === 'A') link = linkAddress(node.getAttribute('href') ?? '') ?? link;

  const style = node.getAttribute(PASTED_STYLE) ?? '';
  const weight = /(?:^|;)\s*font-weight\s*:\s*([a-z0-9]+)/i.exec(style)?.[1]?.toLowerCase();
  const slant = /(?:^|;)\s*font-style\s*:\s*([a-z]+)/i.exec(style)?.[1]?.toLowerCase();

  if (weight === 'bold' || weight === 'bolder' || Number(weight) >= 600) bold = true;

  if (weight === 'normal' || (Number(weight) > 0 && Number(weight) < 600)) bold = false;

  if (slant === 'italic' || slant === 'oblique') italic = true;

  if (slant === 'normal') italic = false;

  return { bold, italic, link };
}

type Reading = { blocks: { list: boolean; inline: Inline[] }[]; open: boolean; pasted: boolean; live: boolean };

function current(reading: Reading): { list: boolean; inline: Inline[] } {
  if (!reading.open) {
    reading.blocks.push({ list: false, inline: [] });
    reading.open = true;
  }

  return reading.blocks.at(-1)!;
}

function dropPlaceholder(parent: Node, reading: Reading): void {
  const last = parent.lastChild;
  const inline = reading.blocks.at(-1)?.inline;

  if (reading.live && last && isElement(last) && last.tagName === 'BR' && !isFiller(last) && inline?.at(-1)?.t === 'break') inline.pop();
}

function walk(node: Node, marks: Marks, reading: Reading): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const raw = node.textContent ?? '';
    const text = reading.pasted ? raw.replace(/[ \t\n\r\f]+/g, ' ') : raw;

    if (text !== '' && !(reading.pasted && !reading.open && text.trim() === '')) current(reading).inline.push({ t: 'text', text, marks });

    return;
  }

  if (!isElement(node) || SKIPPED.has(node.tagName.toUpperCase())) return;

  const tag = node.tagName.toUpperCase();

  if (tag === 'BR') {
    if (!isFiller(node)) current(reading).inline.push({ t: 'break' });

    return;
  }

  if (isField(node)) {
    const field = fieldOf(node.getAttribute('data-field') ?? '');

    if (field) current(reading).inline.push({ t: 'field', field: field.id, fallback: node.getAttribute('data-fallback') ?? '', marks });

    return;
  }

  const block = BLOCKS.has(tag);
  const fresh = reading.open && reading.blocks.at(-1)?.inline.length === 0;

  if (block && !fresh) {
    reading.blocks.push({ list: tag === 'LI', inline: [] });
    reading.open = true;
  } else if (block && tag === 'LI') {
    reading.blocks.at(-1)!.list = true;
  }

  const inner = marksOf(node, marks);

  for (let child = node.firstChild; child !== null; child = child.nextSibling) walk(child, inner, reading);

  if (block) {
    dropPlaceholder(node, reading);
    reading.open = false;
  }
}

function scan(root: Node, how: { pasted?: boolean; live?: boolean }): Reading {
  const reading: Reading = { blocks: [], open: false, pasted: how.pasted ?? false, live: how.live ?? false };

  for (let child = root.firstChild; child !== null; child = child.nextSibling) walk(child, PLAIN, reading);

  if (reading.open) dropPlaceholder(root, reading);

  return reading;
}

function flowed(blocks: Block[], flow: Flow): Rich {
  return normal(flow === 'line' ? [{ list: false, inline: blocks.flatMap((block, at): Inline[] => [...(at > 0 ? [{ t: 'text', text: ' ', marks: PLAIN } as const] : []), ...block.inline.map((one): Inline => (one.t === 'break' ? { t: 'text', text: ' ', marks: PLAIN } : one))]) }] : blocks);
}

export const read = (root: Node, flow: Flow): Rich => flowed(scan(root, { live: true }).blocks, flow);

const isBare = (one: Inline) => one.t === 'break' || (one.t === 'text' && one.text.trim() === '');

/** A break at the end of a paragraph only holds it open, but in the last one somebody may have marked the end of a line. */
function trimmedEdges(inline: readonly Inline[], isLast: boolean): Inline[] {
  const out = inline.slice(0, isLast && !inline.every(isBare) ? undefined : inline.findLastIndex((one) => !isBare(one)) + 1);
  const first = out[0];

  if (first?.t === 'text') out[0] = { ...first, text: first.text.trimStart() };

  const last = out.at(-1);

  if (last?.t === 'text') out[out.length - 1] = { ...last, text: last.text.trimEnd() };

  return out;
}

export function readPasted(html: string, flow: Flow): Rich {
  const inert = html
    .replace(/<(style|xml)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace(/(<[a-z][^>]*?\s)style(\s*=)/gi, `$1${PASTED_STYLE}$2`);

  const kept = (one: Inline): Inline => (flow === 'blocks' || one.t === 'break' ? one : { ...one, marks: { ...one.marks, bold: false, link: null } });
  const blocks = normal(scan(new DOMParser().parseFromString(inert, 'text/html').body, { pasted: true }).blocks).map((block, at, all) => ({ list: block.list, inline: trimmedEdges(block.inline, at === all.length - 1).map(kept) }));

  return flowed(normal(blocks).filter((block) => block.inline.length > 0), flow);
}

export const readPastedText = (text: string, flow: Flow): Rich =>
  flowed(
    text
      .replace(/\r\n?/g, '\n')
      .split(/\n{2,}/)
      .map((paragraph) => ({ list: false, inline: paragraph.split('\n').flatMap((line, at): Inline[] => [...(at > 0 ? [{ t: 'break' } as const] : []), { t: 'text', text: line, marks: PLAIN }]) })),
    flow,
  );

export function shows(root: HTMLElement, rich: Rich, flow: Flow): boolean {
  const probe = root.ownerDocument.createElement('div');

  render(probe, rich, flow);

  return probe.innerHTML === root.innerHTML;
}

function places(root: Node, flow: Flow): number {
  const { blocks } = scan(root, {});
  const inside = blocks.reduce((all, block) => all + block.inline.reduce((sum, one) => sum + (one.t === 'text' ? one.text.length : 1), 0), 0);

  return inside + (flow === 'line' ? 0 : Math.max(0, blocks.length - 1));
}

export function placeOf(root: HTMLElement, container: Node, offset: number, flow: Flow): number | undefined {
  if (!root.contains(container)) return undefined;

  const field = (isElement(container) ? container : container.parentElement)?.closest('[data-field]');
  const range = root.ownerDocument.createRange();

  range.setStart(root, 0);

  if (field && field !== root && root.contains(field)) range.setEndAfter(field);
  else range.setEnd(container, offset);

  return places(range.cloneContents(), flow);
}

type Point = { node: Node; offset: number };

const indexIn = (node: Node): number => Array.prototype.indexOf.call(node.parentNode?.childNodes ?? [], node);

export function pointAt(root: HTMLElement, place: number, flow: Flow): Point {
  let passed = 0;
  let best: Point | undefined;
  let found: Point | undefined;
  let started = false;
  let closed = false;
  let holds = false;

  const enter = (element: HTMLElement) => {
    if (started && (closed || holds) && flow === 'blocks') {
      if (passed === place && best) found = best;

      passed += 1;
      best = undefined;
    }

    started = true;
    closed = false;
    holds = false;

    if (passed === place) best = { node: element, offset: 0 };
  };

  const leaf = () => {
    if (closed && flow === 'blocks') passed += 1;

    closed = false;
  };

  const visit = (node: Node): void => {
    if (found) return;

    if (node.nodeType === Node.TEXT_NODE) {
      const length = node.textContent?.length ?? 0;

      leaf();

      if (place >= passed && place <= passed + length) found = { node, offset: place - passed };

      passed += length;
      holds = true;
      started = true;

      return;
    }

    if (!isElement(node) || SKIPPED.has(node.tagName.toUpperCase()) || isFiller(node)) return;

    if (node.tagName === 'BR' || isField(node)) {
      leaf();

      if (passed === place) found = { node: node.parentNode ?? root, offset: indexIn(node) };

      passed += 1;
      holds = true;
      started = true;

      if (passed === place) best = { node: node.parentNode ?? root, offset: indexIn(node) + 1 };

      return;
    }

    const block = BLOCKS.has(node.tagName.toUpperCase());

    if (block) enter(node);

    for (let child = node.firstChild; child !== null && !found; child = child.nextSibling) visit(child);

    if (block) closed = true;
  };

  for (let child = root.firstChild; child !== null && !found; child = child.nextSibling) visit(child);

  return found ?? best ?? { node: root, offset: root.childNodes.length };
}

export type Selected = { start: number; end: number };

export function selectionIn(root: HTMLElement, flow: Flow): Selected | undefined {
  const selection = root.ownerDocument.getSelection();

  if (!selection || selection.rangeCount === 0) return undefined;

  const range = selection.getRangeAt(0);
  const start = placeOf(root, range.startContainer, range.startOffset, flow);
  const end = placeOf(root, range.endContainer, range.endOffset, flow);

  return start === undefined || end === undefined ? undefined : { start: Math.min(start, end), end: Math.max(start, end) };
}

export function select(root: HTMLElement, selected: Selected, flow: Flow): void {
  const selection = root.ownerDocument.getSelection();
  const from = pointAt(root, selected.start, flow);
  const to = pointAt(root, selected.end, flow);
  const range = root.ownerDocument.createRange();

  range.setStart(from.node, from.offset);
  range.setEnd(to.node, to.offset);
  selection?.removeAllRanges();
  selection?.addRange(range);
}

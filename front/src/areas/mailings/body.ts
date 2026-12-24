/** What the editor of the first mail tool kept: a tree of paragraphs, headings, lists, pictures and buttons, as JSON or as HTML. */
type Node = {
  type?: string;
  text?: string;
  content?: Node[];
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
};

const safe = (text: unknown) =>
  String(text ?? '').replace(
    /[&<>"]/g,
    (one) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[one]!,
  );

const TAGS: Record<string, string> = {
  paragraph: 'p',
  blockquote: 'blockquote',
  bulletList: 'ul',
  orderedList: 'ol',
  listItem: 'li',
};
const MARKS: Record<string, string> = {
  bold: 'strong',
  italic: 'em',
  underline: 'u',
  strike: 's',
};

const drawn = (node: Node): string => {
  const { type = '', attrs = {}, marks = [] } = node;
  if (type === 'text')
    return marks.reduce(
      (html, { type: mark, attrs: its }) =>
        mark === 'link'
          ? `<a href="${safe(its?.href)}">${html}</a>`
          : mark in MARKS
            ? `<${MARKS[mark]}>${html}</${MARKS[mark]}>`
            : html,
      safe(node.text),
    );
  const inside = (node.content ?? []).map(drawn).join('');
  if (type === 'hardBreak') return '<br>';
  if (type === 'horizontalRule' || type === 'divider') return '<hr>';
  if (type === 'variableTag') return `{${safe(attrs.variable ?? attrs.label)}}`;
  if (type === 'image')
    return `<img src="${safe(attrs.src)}" alt="${safe(attrs.alt)}">`;
  if (type === 'button')
    return `<p><a href="${safe(attrs.href ?? attrs.url)}">${inside || safe(attrs.label ?? attrs.text)}</a></p>`;
  if (type === 'heading') {
    const level = Math.min(Math.max(Number(attrs.level) || 2, 1), 6);

    return `<h${level}>${inside}</h${level}>`;
  }

  return type in TAGS ? `<${TAGS[type]}>${inside}</${TAGS[type]}>` : inside;
};

/** A page that a frame can show of what somebody had written in it. */
export const pageOf = (body: string): string => {
  try {
    const node = JSON.parse(body) as Node;
    if (typeof node === 'object' && node !== null) return drawn(node);
  } catch {
    // It is no tree.
  }

  return /<\w+[\s>]/.test(body)
    ? body
    : body
        .split(/\n{2,}/)
        .map((part) => `<p>${safe(part).replaceAll('\n', '<br>')}</p>`)
        .join('');
};

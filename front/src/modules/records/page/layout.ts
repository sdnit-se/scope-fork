import { type Kind } from 'scope';

import { fieldOf, kindOf } from '@/records/kinds';
import { isAbout, lookOf } from '@/records/values';

/** What the page of a kind of record keeps in its field `layout`. */
export type Layout = {
  tabs: Tab[];
  /** The tab that is open from the start where there is no room for the first one beside the others: on a phone and in the panel. */
  opens?: string;
};

/** The first tab stands to the left of the others, where there is room for it. */
export type Tab = {
  id: string;
  title: string;
  icon?: string | null;
  blocks: Block[];
};

export type Block = {
  id: string;
  /** `fields`, `field`, `text` and `web`, or the name of a block that an area brings, such as `notes`. */
  type: string;
  title?: string | null;
  /** Only on a phone, or only on a screen that is wider. */
  only?: 'phone' | 'screen';
  [setting: string]: unknown;
};

/** Fields in groups, each with a title when there are several. */
export type FieldsBlock = Block & {
  type: 'fields';
  groups?: { title?: string | null; fields: string[] }[];
  /** Those that stand folded under "More". */
  more?: string[];
  /** Fields that the page does not name, such as those made later, stand last among the groups, and else under "More" or nowhere. */
  rest?: 'shown' | 'more' | 'none';
};

/** One field by itself. Of what links to the record it shows the records, as cards or in a table. */
export type FieldBlock = Block & {
  type: 'field';
  field: string;
  looks?: 'cards' | 'table' | 'editor';
  columns?: { field: string; width?: number }[];
};

export const layoutOf = (kept: unknown): Layout | undefined => {
  const { tabs, opens } = (kept ?? {}) as Partial<Layout>;
  if (!Array.isArray(tabs)) return undefined;

  return {
    opens,
    tabs: tabs.map((tab, at) => ({
      ...tab,
      id: tab.id ?? `tab-${at}`,
      blocks: (Array.isArray(tab.blocks) ? tab.blocks : []).map(
        (block, nr) => ({ ...block, id: block.id ?? `block-${at}-${nr}` }),
      ),
    })),
  };
};

/** Fields that no page shows by itself: the name at the top, what every record has, and what is edited together with another. */
const isApart = (kind: Kind, name: string) => {
  const field = fieldOf(kind, name);

  return (
    field === undefined ||
    field.common ||
    name === kind.label ||
    ['secret', 'data', 'prose'].includes(field.type) ||
    (field.type === 'links' && !isAbout(field)) ||
    kind.fields.some(
      (other) =>
        lookOf(other).more === name ||
        (lookOf(other).as === 'name' && other.reads?.includes(name)),
    )
  );
};

/** Fields that a block names and that may be seen, group by group, with those it does not name where it says that they go. */
export const groupsOf = (block: FieldsBlock, kind: Kind) => {
  const seen = (names: string[] = []) =>
    names.filter((name) => fieldOf(kind, name) !== undefined);
  const groups = (block.groups ?? []).map(({ title, fields }) => ({
    title,
    fields: seen(fields),
  }));
  const more = seen(block.more);
  const named = new Set([...groups.flatMap(({ fields }) => fields), ...more]);
  const rest = kind.fields
    .map(({ name }) => name)
    .filter((name) => !named.has(name) && !isApart(kind, name));
  const where = block.rest ?? (block.groups ? 'more' : 'shown');

  if (where === 'shown' && rest.length > 0) {
    const last = groups.at(-1);
    if (last === undefined) groups.push({ title: undefined, fields: rest });
    else last.fields = [...last.fields, ...rest];
  }

  return {
    groups: groups.filter(({ fields }) => fields.length > 0),
    more: where === 'more' ? [...more, ...rest] : more,
  };
};

/** The page of a kind that nobody has arranged one for: its fields, what links to it, and what every record can have. */
export const usual = (kind: Kind, kinds: Kind[]): Layout => {
  const linked = kind.fields.filter(
    (field) => field.type === 'links' && !isAbout(field),
  );
  const has = (name: string) => kindOf(kinds, name) !== undefined;
  const one = (type: string, title: string, icon: string): Tab => ({
    id: type,
    title,
    icon,
    blocks: [{ id: type, type, title }],
  });

  return {
    tabs: [
      {
        id: 'home',
        title: 'Home',
        icon: 'IconHome',
        blocks: [
          { id: 'fields', type: 'fields', title: 'Fields' },
          ...linked.map(({ name, words }) => ({
            id: name,
            type: 'field',
            title: words,
            field: name,
            looks: 'cards',
          })),
        ],
      },
      ...(fieldOf(kind, 'body') !== undefined
        ? [
            {
              id: 'text',
              title: 'Text',
              icon: 'IconNotes',
              blocks: [
                { id: 'body', type: 'field', field: 'body', looks: 'editor' },
              ],
            },
          ]
        : []),
      one('timeline', 'Timeline', 'IconTimelineEvent'),
      ...(has('about') && kind.name !== 'note' && kind.name !== 'task'
        ? [
            ...(has('task') ? [one('tasks', 'Tasks', 'IconCheckbox')] : []),
            ...(has('note') ? [one('notes', 'Notes', 'IconNotes')] : []),
          ]
        : []),
      ...(has('file') ? [one('files', 'Files', 'IconPaperclip')] : []),
    ],
  };
};

/** The layout as somebody sees it: without the blocks that there is nothing to show in, and the tabs that this leaves empty. */
export const seenBy = (
  layout: Layout,
  isShown: (block: Block) => boolean,
): Layout => ({
  ...layout,
  tabs: layout.tabs
    .map((tab) => ({ ...tab, blocks: tab.blocks.filter(isShown) }))
    .filter(({ blocks }) => blocks.length > 0),
});

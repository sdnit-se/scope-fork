import { type Field, type Kind } from 'scope';

import { fieldOf, kindOf } from '@/records/kinds';
import { isAbout, isMade, isWritten, lookOf } from '@/records/values';
import { areas } from '~/areas/all';

/** What the page of a kind of record keeps in its field `layout`. */
export type Layout = {
  tabs: Tab[];
  /** The tab that is open from the start where there is no room for the first one beside the others: on a phone and in the panel. */
  opens?: string;
  /** `false` when the first tab does not stand to the left of the others, but among them. */
  left?: false;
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
  /** Only on a phone and in the panel, or only on a page that is wider. */
  only?: 'phone' | 'screen';
  [setting: string]: unknown;
};

/** Fields in groups, each with a title when there are several. */
export type FieldsBlock = Block & {
  type: 'fields';
  groups?: { title?: string | null; fields: string[] }[];
  /** Those that stand folded under "More". */
  more?: string[];
  /**
   * Where the fields are that the page does not name: under "More", or nowhere. With `shown` those that the company makes for
   * itself later on stand last among the groups, and only what a release brings is under "More".
   */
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
  const { tabs, opens, left } = (kept ?? {}) as Partial<Layout>;
  if (!Array.isArray(tabs)) return undefined;

  return {
    ...(opens !== undefined && { opens }),
    ...(left === false && { left }),
    tabs: tabs.map((tab, at) => ({
      ...tab,
      id: tab.id ?? `tab-${at}`,
      blocks: (Array.isArray(tab.blocks) ? tab.blocks : []).map(
        (block, nr) => ({ ...block, id: block.id ?? `block-${at}-${nr}` }),
      ),
    })),
  };
};

/** What the program keeps for itself: what a record has become a part of, and where somebody has dragged it on a board. */
const INNER = ['merged_into', 'place'];

/** Fields that no page shows by itself: the name and the picture at the top, what every record has, and what is edited together with another. */
const isApart = (kind: Kind, name: string) => {
  const field = fieldOf(kind, name);

  return (
    field === undefined ||
    field.common ||
    name === kind.label ||
    INNER.includes(name) ||
    ['secret', 'data', 'prose'].includes(field.type) ||
    // The picture stands beside the name.
    (field.links === 'file' && !field.sets) ||
    // What is kept of an address is called by its hash, which tells nobody anything.
    field.links === 'address' ||
    (field.type === 'links' && !isAbout(field)) ||
    kind.fields.some(
      (other) =>
        [lookOf(other).more, lookOf(other).through].includes(name) ||
        (isMade(other) && other.reads?.includes(name)),
    )
  );
};

/** Every field that a page can show, with what every record has last. */
export const fieldsFor = (kind: Kind) => [
  ...kind.fields.map(({ name }) => name).filter((name) => !isApart(kind, name)),
  ...EVERY.filter((name) => fieldOf(kind, name) !== undefined),
];

/** What Scope says of each record by itself. A page shows it where the company wants it, and not under "More" by itself. */
export const EVERY = ['made_at', 'made_by', 'changed_at', 'changed_by'];

/** Whether a new record can be given a value in a field, be it in the parts that a name is made of. */
const isAsked = (kind: Kind, field: Field) =>
  !['links', 'secret', 'data'].includes(field.type) && isWritten(kind, field);

/** What the form for a new record asks for, and the other fields that can be filled in. */
export const askedBy = (layout: Layout, kind: Kind) => {
  const asked = kind.fields
    .filter((field) => isAsked(kind, field))
    .map(({ name }) => name);
  const named = layout.tabs
    .flatMap(({ blocks }) => blocks as FieldsBlock[])
    .flatMap(({ groups = [] }) => groups.flatMap(({ fields }) => fields));
  const shown = [...new Set(named)].filter((name) => asked.includes(name));
  const others = asked.filter(
    (name) =>
      !shown.includes(name) && (name === kind.label || !isApart(kind, name)),
  );

  return shown.length > 0
    ? { shown, others }
    : { shown: others, others: [] as string[] };
};

/**
 * Fields that a block names and that people can see and read, group by group, with those it does not name where it says that they go. A group
 * without any is among them, for whoever is about to put some in it.
 */
export const groupsOf = (block: FieldsBlock, kind: Kind) => {
  const seen = (names: string[] = []) =>
    names.filter(
      (name) => (fieldOf(kind, name)?.type ?? 'data') !== 'data',
    );
  const groups = (block.groups ?? []).map(({ title, fields }) => ({
    title,
    fields: seen(fields),
  }));
  const more = seen(block.more);
  const named = new Set([...groups.flatMap(({ fields }) => fields), ...more]);
  const rest = kind.fields
    .map(({ name }) => name)
    .filter((name) => !named.has(name) && !isApart(kind, name));
  if (!block.groups)
    return { groups: [{ title: undefined, fields: rest }], more };

  const shown = rest.filter(
    (name) => block.rest === 'shown' && name.startsWith('c_'),
  );
  const last = groups.at(-1);
  if (last === undefined) groups.push({ title: undefined, fields: shown });
  else last.fields = [...last.fields, ...shown];

  return {
    groups,
    more:
      block.rest === 'none'
        ? more
        : [...more, ...rest.filter((name) => !shown.includes(name))],
  };
};

/** The form of a kind that nobody has arranged one for. */
export const usualForm: Layout = {
  tabs: [
    {
      id: 'new',
      title: 'New',
      blocks: [{ id: 'fields', type: 'fields', title: 'Fields' }],
    },
  ],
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
      ...areas.flatMap(({ tabs }) =>
        (tabs?.[kind.name] ?? []).map(({ type, title, icon }) =>
          one(type, title, icon),
        ),
      ),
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

import { type Block, type Layout, type Tab } from '@/records/page/layout';

/** Moves one of a list to where another stands. */
export const moved = <T>(all: T[], from: number, to: number): T[] => {
  const rest = all.toSpliced(from, 1);

  return rest.toSpliced(to, 0, all[from]);
};

/** Puts something else in the place of a tab: one, several or none. */
export const withTab = (
  layout: Layout,
  id: string,
  next: (tab: Tab) => Tab[],
): Layout => ({
  ...layout,
  tabs: layout.tabs.flatMap((tab) => (tab.id === id ? next(tab) : [tab])),
});

/** Puts something else in the place of a block. */
export const withBlock = (
  layout: Layout,
  id: string,
  next: (block: Block) => Block[],
): Layout => ({
  ...layout,
  tabs: layout.tabs.map((tab) => ({
    ...tab,
    blocks: tab.blocks.flatMap((block) =>
      block.id === id ? next(block) : [block],
    ),
  })),
});

export const copyOf = (block: Block): Block => ({
  ...structuredClone(block),
  id: crypto.randomUUID(),
});

export type Group = { title?: string | null; fields: string[] };

/** A line of a list of fields that is being arranged: a field, or the heading that those after it stand under. */
export type Line =
  | { id: string; field: string }
  | { id: string; title: string }
  | { id: string; hides: true };

/** The groups, and after them the fields that do not show, as lines that can be dragged past each other. */
export const linesOf = (
  groups: Group[],
  hidden: string[],
  isTitled: boolean,
): Line[] => [
  ...groups.flatMap(({ title, fields }, at): Line[] => [
    ...(isTitled ? [{ id: `title-${at}`, title: title ?? '' }] : []),
    ...fields.map((field) => ({ id: field, field })),
  ]),
  { id: 'hides', hides: true },
  ...hidden.map((field) => ({ id: field, field })),
];

export const groupsIn = (lines: Line[]) => {
  const groups: Group[] = [];
  const hidden: string[] = [];
  let hides = false;
  for (const line of lines) {
    if ('hides' in line) hides = true;
    else if ('title' in line) groups.push({ title: line.title, fields: [] });
    else if (hides) hidden.push(line.field);
    else {
      if (groups.length === 0) groups.push({ fields: [] });
      groups.at(-1)?.fields.push(line.field);
    }
  }

  return { groups, hidden };
};

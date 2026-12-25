import { type Id, type Kind, type Linked, type Row } from 'scope';
import { NavigationMenuItemType } from 'twenty-shared/types';

import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { fieldOf, isInner, kindOf } from '@/records/kinds';
import { type View as Listed } from '@/views/types/View';
import { ViewType } from '~/types/old';
import { type ENTRY, type PAGE, type VIEW } from '@/start/questions';

export type View = Row<'view', (typeof VIEW)[number]>;
export type Page = Row<'page', (typeof PAGE)[number]>;
export type Entry = Row<'entry', (typeof ENTRY)[number]>;

type Ask = { kind: string; where?: unknown };

/** Whether a view or a menu entry only stands in for one that nobody has made yet. */
export const isStandIn = (id: string) => id.startsWith('all.');

/** The kinds that people have lists of. */
const listed = (kinds: Kind[]) => kinds.filter(({ name }) => !isInner(name));

/** Every field that a question tests, however deep it stands there. */
const testedIn = (where: unknown): string[] =>
  typeof where !== 'object' || where === null
    ? []
    : Object.entries(where).flatMap(([name, value]) =>
        name === 'field' && typeof value === 'string'
          ? [value.split('.')[0]]
          : testedIn(value),
      );

/** Whether the server answers that question. It refuses one that sorts out by what somebody may not see, or by what is gone. */
export const isAnswered = (kind: Kind | undefined, where: unknown) =>
  kind !== undefined && testedIn(where).every((name) => fieldOf(kind, name));

/** The views that somebody can go to. A kind without one has a list of its first fields. */
export const views = (kinds: Kind[], every: View[]): Listed[] => {
  // What somebody may not see, or what is gone, is not among them.
  const all = every.filter(({ ask }) =>
    isAnswered(kindOf(kinds, (ask as Ask).kind), (ask as Ask).where),
  );
  const own = listed(kinds)
    .filter(
      ({ name }) =>
        !all.some(({ ask, owner }) => !owner && (ask as Ask).kind === name),
    )
    .map(({ name, words, fields }): View => ({
      id: `all.${name}`,
      name: words,
      icon: null,
      looks: 'table',
      ask: { kind: name },
      columns: fields
        .filter(({ common, type }) => !common && type !== 'secret')
        .slice(0, 8)
        .map(({ name }) => ({ field: name })),
      groups: null,
      place: 0,
      owner: null,
    }));

  return [...own, ...all].flatMap((view) => {
    const kind = kindOf(kinds, (view.ask as Ask).kind);
    if (!kind) return [];

    return {
      id: view.id,
      name: view.name ?? '',
      icon: view.icon ?? '',
      type: view.looks === 'board' ? ViewType.KANBAN : ViewType.TABLE,
      kind: kind.name,
      position: view.place ?? 0,
      isOwn: Boolean(view.owner),
      columns: ((view.columns ?? []) as { field: string }[])
        .map(({ field }) => field)
        .filter((name) => fieldOf(kind, name)),
    };
  });
};

const leadsTo = ({ kind, target, address }: Entry) => {
  if (kind) return { type: NavigationMenuItemType.OBJECT, kind };
  if (address) return { type: NavigationMenuItemType.LINK, link: address };
  const to = target as Linked | null;
  if (!to) return { type: NavigationMenuItemType.FOLDER };
  if (to.kind === 'view')
    return { type: NavigationMenuItemType.VIEW, viewId: to.id };

  return {
    type: NavigationMenuItemType.RECORD,
    kind: to.kind,
    record: { id: to.id, name: to.name ?? '' },
  };
};

/** What somebody has taken away from the menu for themselves. */
export const takenAway = (all: Entry[]) => {
  const one = all.find(({ sort }) => sort === 'hides');

  return { id: one?.id, ids: one?.takes_away ?? [] };
};

/** The menu. Until a company has arranged one it is the kinds there are. */
export const entries = (kinds: Kind[], all: Entry[]): NavigationMenuItem[] => [
  ...(all.some(({ member }) => !member)
    ? []
    : listed(kinds).map(({ name }, position) => ({
        id: `all.${name}`,
        type: NavigationMenuItemType.OBJECT,
        kind: name,
        position,
      }))),
  ...all
    // One that leads to something closed or in the trash is not shown, until that is back.
    .filter(
      ({ sort, target }) => sort !== 'hides' && (sort !== 'record' || target),
    )
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      icon: entry.icon,
      color: entry.color,
      folderId: entry.folder?.id,
      position: entry.place ?? 0,
      userWorkspaceId: entry.member?.id,
      ...leadsTo(entry),
    })),
];

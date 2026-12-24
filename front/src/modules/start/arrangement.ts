import { type Id, type Kind, type Linked, type Row } from 'scope';
import { NavigationMenuItemType } from 'twenty-shared/types';

import { objects } from '@/start/kinds';
import { type View as Listed } from '@/views/types/View';
import { ViewKey } from '@/views/types/ViewKey';
import { ViewType, ViewVisibility } from '~/types/old';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

export const VIEW = [
  'name',
  'icon',
  'looks',
  'ask',
  'columns',
  'groups',
  'place',
  'owner',
] as const;
export const PAGE = ['name', 'sort', 'kind', 'layout'] as const;
export const ENTRY = [
  'name',
  'icon',
  'color',
  'kind',
  'target',
  'address',
  'folder',
  'place',
  'member',
  'takes_away',
  'sort',
] as const;

export type View = Row<'view', (typeof VIEW)[number]>;
export type Page = Row<'page', (typeof PAGE)[number]>;
export type Entry = Row<'entry', (typeof ENTRY)[number]>;

const MADE = {
  createdAt: '',
  updatedAt: '',
  applicationId: '',
  universalIdentifier: '',
  isActive: true,
  isSystemSideEffect: false,
};

type Ask = { kind: string };

/** The views that somebody can go to. A kind without one has a list of its first fields. */
export const views = (kinds: Kind[], all: View[]): Listed[] => {
  const known = new Map(kinds.map((kind) => [kind.name, kind]));
  const own = objects(kinds)
    .filter(
      ({ id, isSystem }) =>
        !isSystem &&
        !all.some(({ ask, owner }) => !owner && (ask as Ask).kind === id),
    )
    .map(({ id, labelPlural }): View => ({
      id: `all.${id}`,
      name: labelPlural,
      icon: null,
      looks: 'table',
      ask: { kind: id },
      columns: (known.get(id)?.fields ?? [])
        .filter(({ common, type }) => !common && type !== 'secret')
        .slice(0, 8)
        .map(({ name }) => ({ field: name })),
      groups: null,
      place: 0,
      owner: null,
    }));

  // What somebody may not see, or what is gone, is not among them.
  return [...own, ...all].flatMap((view) => {
    const kind = known.get((view.ask as Ask).kind);
    if (!kind) return [];

    return {
      id: view.id,
      name: view.name ?? '',
      icon: view.icon ?? '',
      key: isStandIn(view.id) ? ViewKey.INDEX : null,
      type: view.looks === 'board' ? ViewType.KANBAN : ViewType.TABLE,
      objectMetadataId: kind.name,
      position: view.place ?? 0,
      visibility: view.owner
        ? ViewVisibility.UNLISTED
        : ViewVisibility.WORKSPACE,
      columns: ((view.columns ?? []) as { field: string }[])
        .map(({ field }) => field)
        .filter((name) => kind.fields.some((one) => one.name === name)),
    };
  });
};

const leadsTo = ({ kind, target, address }: Entry) => {
  if (kind)
    return {
      type: NavigationMenuItemType.OBJECT,
      targetObjectMetadataId: kind,
    };
  if (address) return { type: NavigationMenuItemType.LINK, link: address };
  const to = target as Linked | null;
  if (!to) return { type: NavigationMenuItemType.FOLDER };
  if (to.kind === 'view')
    return { type: NavigationMenuItemType.VIEW, viewId: to.id };
  return {
    type: NavigationMenuItemType.RECORD,
    targetObjectMetadataId: to.kind,
    targetRecordId: to.id,
    targetRecordIdentifier: { id: to.id, labelIdentifier: to.name ?? '' },
  };
};

/** Whether a view or a menu entry only stands in for one that nobody has made yet. */
export const isStandIn = (id: string) => id.startsWith('all.');

/** What somebody has taken away from the menu for themselves. */
export const takenAway = (all: Entry[]) => {
  const one = all.find(({ sort }) => sort === 'hides');

  return { id: one?.id, ids: one?.takes_away ?? [] };
};

/** The menu. Until a company has arranged one it is the kinds there are. */
export const entries = (kinds: Kind[], all: Entry[]): NavigationMenuItem[] => {
  const arranged = all.some(({ member }) => !member);
  const own = objects(kinds)
    .filter(({ isSystem }) => !isSystem)
    .map(
      ({ id }, place) =>
        ({
          ...(Object.fromEntries(ENTRY.map((field) => [field, null])) as Omit<
            Entry,
            'id'
          >),
          id: `all.${id}`,
          sort: 'kind',
          kind: id,
          place,
        }) satisfies Entry,
    );
  return (
    [...(arranged ? [] : own), ...all]
      // One that leads to something closed or in the trash is not shown, until that is back.
      .filter(
        ({ sort, target }) => sort !== 'hides' && (sort !== 'record' || target),
      )
      .map((entry) => ({
        ...MADE,
        id: entry.id,
        name: entry.name,
        icon: entry.icon,
        color: entry.color,
        folderId: entry.folder?.id,
        position: entry.place ?? 0,
        userWorkspaceId: entry.member?.id,
        ...leadsTo(entry),
      }))
  );
};

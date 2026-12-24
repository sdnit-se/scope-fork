import { type Id, type Kind, type Linked, type Row } from 'scope';
import { NavigationMenuItemType, ViewType } from 'twenty-shared/types';

import { type FlatView } from '@/metadata-store/types/FlatView';
import { type FlatViewField } from '@/metadata-store/types/FlatViewField';
import { type FlatViewGroup } from '@/metadata-store/types/FlatViewGroup';
import { type FlatViewSort } from '@/metadata-store/types/FlatViewSort';
import { AggregateOperations } from '@/object-record/record-table/constants/AggregateOperations';
import { objects } from '@/start/kinds';
import { ViewKey } from '@/views/types/ViewKey';
import {
  type NavigationMenuItem,
  ViewSortDirection,
  ViewVisibility,
} from '~/generated-metadata/graphql';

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

type Column = { field: string; width?: number; total?: string };
type Groups = {
  by: string;
  shown?: string[];
  sum?: string;
  hide_empty?: boolean;
};
type Ask = { kind: string; where?: object; order?: string[] };

const figure = (total?: string) =>
  total === undefined
    ? null
    : (AggregateOperations[
        total.toUpperCase() as keyof typeof AggregateOperations
      ] ?? null);

/** The views in the stores that the lists read. A kind without one has a list of its first fields. */
export const views = (kinds: Kind[], all: View[]) => {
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
  const listed: FlatView[] = [];
  const viewFields: FlatViewField[] = [];
  const viewSorts: FlatViewSort[] = [];
  const viewGroups: FlatViewGroup[] = [];

  for (const view of [...own, ...all]) {
    const ask = view.ask as Ask;
    const groups = view.groups as Groups | null;
    const field = (name: string) => `${ask.kind}.${name}`;
    // What somebody may not see, or what is gone, is not asked for.
    const seen = (name: string) =>
      known.get(ask.kind)?.fields.some((one) => one.name === name) ?? false;
    if (!known.has(ask.kind)) continue;

    listed.push({
      id: view.id,
      name: view.name ?? '',
      icon: view.icon ?? '',
      key: isStandIn(view.id) ? ViewKey.INDEX : null,
      type: view.looks === 'board' ? ViewType.KANBAN : ViewType.TABLE,
      objectMetadataId: ask.kind,
      position: view.place ?? 0,
      visibility: view.owner
        ? ViewVisibility.UNLISTED
        : ViewVisibility.WORKSPACE,
      createdByUserWorkspaceId: view.owner?.id,
      isActive: true,
      isCompact: false,
      shouldHideEmptyGroups: groups?.hide_empty ?? false,
      mainGroupByFieldMetadataId:
        groups && seen(groups.by) ? field(groups.by) : null,
      kanbanAggregateOperation: groups?.sum
        ? AggregateOperations.SUM
        : AggregateOperations.COUNT,
      kanbanAggregateOperationFieldMetadataId: groups?.sum && field(groups.sum),
    });
    ((view.columns ?? []) as Column[])
      .filter((column) => seen(column.field))
      .forEach((column, position) =>
        viewFields.push({
          id: `${view.id}.${column.field}`,
          viewId: view.id,
          fieldMetadataId: field(column.field),
          position,
          size: column.width ?? 150,
          aggregateOperation: figure(column.total),
          isActive: true,
          isVisible: true,
        }),
      );
    (ask.order ?? []).forEach((order) => {
      const name = order.replace(/^-/, '');
      viewSorts.push({
        id: `${view.id}.${name}`,
        viewId: view.id,
        fieldMetadataId: field(name),
        direction: order.startsWith('-')
          ? ViewSortDirection.DESC
          : ViewSortDirection.ASC,
      });
    });
    (groups?.shown ?? []).forEach((fieldValue, position) =>
      viewGroups.push({
        id: `${view.id}.${fieldValue}`,
        viewId: view.id,
        fieldValue,
        position,
        isVisible: true,
      }),
    );
  }

  return { views: listed, viewFields, viewSorts, viewGroups };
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
  if (to.kind === 'page')
    return { type: NavigationMenuItemType.PAGE_LAYOUT, pageLayoutId: to.id };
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

import { renderHook } from '@testing-library/react';
import { type PropsWithChildren } from 'react';
import { Route, Routes } from 'react-router-dom';

import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { contextStoreCurrentViewIdComponentState } from '@/context-store/states/contextStoreCurrentViewIdComponentState';
import { lastClickedNavigationMenuItemIdState } from '@/navigation-menu-item/common/states/lastClickedNavigationMenuItemIdState';
import { navigationMenuItemsState } from '@/navigation-menu-item/common/states/navigationMenuItemsState';
import { useIdentifyActiveNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useIdentifyActiveNavigationMenuItems';
import { useNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useNavigationMenuItems';
import { useShown } from '@/navigation-menu-item/display/shown';
import { useDefaultHomePagePath } from '@/navigation/hooks/useDefaultHomePagePath';
import { lastVisitedViewPerObjectMetadataItemState } from '@/navigation/states/lastVisitedViewPerObjectMetadataItemState';
import { type Entry, type View } from '@/start/arrangement';
import { ENTRY } from '@/start/questions';
import { fill } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { namedPages } from '~/areas/routes';
import { Around } from '~/testing/Around';
import { KNOWN, mayChange } from '~/testing/known';

const entry = (id: string, more: Partial<Entry>): Entry => ({
  ...(Object.fromEntries(ENTRY.map((field) => [field, null])) as Omit<
    Entry,
    'id'
  >),
  id,
  place: 0,
  ...more,
});
const view = (id: string, place: number): View => ({
  id,
  name: id,
  icon: null,
  looks: 'table',
  ask: { kind: 'company' },
  columns: [],
  groups: null,
  place,
  owner: null,
});
const linked = (id: string, kind: string, name = id) => ({ id, kind, name });

const at = <T,>(address: string, use: () => T) =>
  renderHook(use, {
    wrapper: ({ children }: PropsWithChildren) => (
      <Around address={address}>
        <Routes>
          <Route path="/objects/:objectNamePlural" element={children} />
          <Route path="/object/:objectNameSingular/:id" element={children} />
          <Route path="*" element={children} />
        </Routes>
      </Around>
    ),
  }).result.current;
const shown = (id: string) => {
  const [item] = jotaiStore
    .get(navigationMenuItemsState.atom)
    .filter((item) => item.id === id);

  return at('/', useShown)(item);
};

beforeEach(async () => {
  resetJotaiStore();
  await fill({
    ...mayChange('news'),
    views: [view('v2', 2), view('v1', 1)],
    entries: [
      entry('people', { sort: 'kind', kind: 'person', place: 9 }),
      entry('empty', { sort: 'folder', name: 'Empty', place: 5 }),
      entry('gone', { sort: 'view', target: linked('v9', 'view'), place: 4 }),
      entry('view', { sort: 'view', target: linked('v1', 'view'), place: 4 }),
      entry('more', { sort: 'folder', name: 'More', color: 'green', place: 3 }),
      entry('companies', {
        sort: 'kind',
        kind: 'company',
        color: 'red',
        place: 2,
      }),
      entry('news', {
        sort: 'address',
        address: '/shebang/news',
        name: 'Nytt',
        folder: { id: 'more', name: 'More' },
        place: 1,
      }),
      entry('closed', { sort: 'kind', kind: 'deal' }),
      // They may see no forms, and give no access.
      entry('forms', { sort: 'address', address: '/forms?tab=all' }),
      entry('access', { sort: 'address', address: '/shebang/access' }),
      entry('elsewhere', {
        sort: 'address',
        address: 'https://example.test/forms',
        place: 10,
      }),
      entry('loved', {
        sort: 'record',
        member: { id: 'sven', name: 'Sven' },
        target: linked('c1', 'company', 'Nordkraft'),
      }),
    ],
  });
});

it('says what a line is called, where it leads and its colour', () => {
  expect(shown('companies')).toMatchObject({
    label: 'Företag',
    to: '/objects/companies?viewId=v1',
    color: 'red',
  });
  expect(shown('companies')).not.toHaveProperty('kindWords');
  expect(shown('view')).toMatchObject({
    label: 'v1',
    kindWords: 'Företag',
    to: '/objects/companies?viewId=v1',
    color: 'blue',
  });
  expect(shown('news')).toMatchObject({ label: 'Nytt', to: '/shebang/news' });
  expect(shown('more')).toMatchObject({
    label: 'Mer',
    to: '',
    color: 'green',
  });
  expect(shown('loved')).toMatchObject({
    label: 'Nordkraft',
    kindWords: 'Företag',
    to: '/object/company/c1',
  });
  expect(shown('closed')).toBeUndefined();
  expect(shown('gone')).toBeUndefined();
  expect(shown('forms')).toBeUndefined();
  expect(shown('access')).toBeUndefined();
});

it('leads to a page once somebody may see what it shows', async () => {
  const entries = [entry('forms', { sort: 'address', address: '/forms' })];
  const named = () => namedPages().map(({ address }) => address);
  await fill({ ...KNOWN, entries });
  expect(shown('forms')).toBeUndefined();
  expect(named()).not.toContain('/forms');
  await fill({ ...mayChange('form'), entries });
  expect(shown('forms')).toBeDefined();
  expect(named()).toContain('/forms');
});

it('leads a kind to the view that was open last, while there is one', () => {
  const { atom } = lastVisitedViewPerObjectMetadataItemState;
  jotaiStore.set(atom, { company: 'v2' });
  expect(shown('companies')?.to).toBe('/objects/companies?viewId=v2');
  jotaiStore.set(atom, { company: 'thrown-away' });
  expect(shown('companies')?.to).toBe('/objects/companies?viewId=v1');
});

it('stands in order, each folder with what is in it, and without what cannot be shown', () => {
  const { inOrder } = at('/', () => useNavigationMenuItems('workspace'));
  expect(inOrder.map(({ id }) => id)).toEqual([
    'companies',
    'more',
    'news',
    'view',
    'people',
    'elsewhere',
  ]);
});

it('begins at the first list of the menu, and at the profile of somebody who may see none', async () => {
  const first = () => at('/', useDefaultHomePagePath).defaultHomePagePath;
  expect(first()).toBe('/objects/companies?viewId=v1');
  await fill({ ...KNOWN, kinds: [] });
  expect(first()).toBe('/settings/profile');
});

it('marks the line that leads to where one is', () => {
  const marked = (address: string) =>
    at(address, useIdentifyActiveNavigationMenuItems)
      .activeNavigationMenuItemIds;
  expect(marked('/objects/companies')).toEqual(['companies']);
  expect(marked('/shebang/news')).toEqual(['news']);

  const { atomFamily } = contextStoreCurrentViewIdComponentState;
  const here = { instanceId: MAIN_CONTEXT_STORE_INSTANCE_ID };
  jotaiStore.set(atomFamily(here), 'v1');
  expect(marked('/objects/companies')).toEqual(['view']);

  // At a record it is the record itself and its list, or else the line that somebody came by.
  expect(marked('/object/company/c1')).toEqual(['loved', 'companies']);
  jotaiStore.set(lastClickedNavigationMenuItemIdState.atom, 'view');
  expect(marked('/object/company/c1')).toEqual(['view']);
});

it('names the kind that one is at when no line leads there', () => {
  expect(at('/object/member/x', useIdentifyActiveNavigationMenuItems)).toEqual({
    activeNavigationMenuItemIds: [],
    kindForOpenedSection: 'member',
  });
});

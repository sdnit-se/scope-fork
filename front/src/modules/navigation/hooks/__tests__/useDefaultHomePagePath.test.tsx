import { renderHook } from '@testing-library/react';

import { useDefaultHomePagePath } from '@/navigation/hooks/useDefaultHomePagePath';
import { lastVisitedViewPerObjectMetadataItemState } from '@/navigation/states/lastVisitedViewPerObjectMetadataItemState';
import { type Entry, type View } from '@/start/arrangement';
import { ENTRY } from '@/start/questions';
import { fill, type Known } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { Around } from '~/testing/Around';
import { KNOWN } from '~/testing/known';

let isMobile = false;
jest.mock('twenty-ui/utilities', () => ({
  ...jest.requireActual('twenty-ui/utilities'),
  useIsMobile: () => isMobile,
}));

const entry = (id: string, place: number, more: Partial<Entry>): Entry => ({
  ...(Object.fromEntries(ENTRY.map((field) => [field, null])) as Omit<
    Entry,
    'id'
  >),
  id,
  place,
  ...more,
});
const VIEW: View = {
  id: 'mine',
  name: 'Mine',
  icon: null,
  looks: 'table',
  ask: { kind: 'person' },
  columns: [],
  groups: null,
  place: 1,
  owner: null,
};
const FOLDER = entry('more', 0, { sort: 'folder', name: 'More' });
const home = async (more: Partial<Known> = {}) => {
  await fill({ ...KNOWN, ...more });

  return renderHook(useDefaultHomePagePath, { wrapper: Around }).result.current
    .defaultHomePagePath;
};

beforeEach(() => {
  isMobile = false;
  resetJotaiStore();
});

it('is the first list in the menu, as the menu shows it', async () => {
  const people = { sort: 'kind', kind: 'person' };
  expect(
    await home({
      entries: [
        FOLDER,
        entry('in', 0, { ...people, folder: { id: 'more', name: 'More' } }),
        entry('after', 1, { sort: 'kind', kind: 'company' }),
      ],
    }),
  ).toMatch(/^\/objects\/people/);
});

it('is the view that stands first', async () => {
  expect(
    await home({
      views: [VIEW],
      entries: [
        entry('view', 0, {
          sort: 'record',
          target: { id: 'mine', kind: 'view', name: 'Mine' },
        }),
      ],
    }),
  ).toBe('/objects/people?viewId=mine');
});

it('is the first view of a list that has several, as it always was, and not the one they were last in', async () => {
  jotaiStore.set(lastVisitedViewPerObjectMetadataItemState.atom, {
    person: 'later',
  });
  expect(
    await home({
      views: [VIEW, { ...VIEW, id: 'later', name: 'Later', place: 2 }],
      entries: [entry('people', 0, { sort: 'kind', kind: 'person' })],
    }),
  ).toBe('/objects/people?viewId=mine');
});

it('is no address, since that may lead away from here', async () => {
  expect(
    await home({
      entries: [
        entry('site', 0, { sort: 'address', address: 'https://a.example' }),
        entry('people', 1, { sort: 'kind', kind: 'person' }),
      ],
    }),
  ).toMatch(/^\/objects\/people/);
});

it('is some list even when the menu has none', async () => {
  expect(await home({ entries: [FOLDER] })).toMatch(/^\/objects\/companies/);
});

it('is their own profile for whoever may see nothing', async () => {
  expect(await home({ kinds: [] })).toBe('/settings/profile');
});

it('is the menu itself on a phone', async () => {
  isMobile = true;
  expect(await home()).toBe('/home');
  expect(await home({ kinds: [] })).toBe('/settings/profile');
});

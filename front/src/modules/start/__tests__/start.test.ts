import { waitFor } from '@testing-library/react';
import { Refused, scope } from 'scope';

import { currentUserWorkspaceState } from '@/auth/states/currentUserWorkspaceState';
import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { metadataStoreState } from '@/metadata-store/states/metadataStoreState';
import { objectMetadataItemsSelector } from '@/object-metadata/states/objectMetadataItemsSelector';
import { type Entry, type View } from '@/start/arrangement';
import { fill, start } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { PermissionFlagType } from '~/generated-metadata/graphql';
import { standingState } from '~/areas/signin/standing';
import { KNOWN, mayChange } from '~/testing/known';

const kept = (key: Parameters<typeof metadataStoreState.atomFamily>[0]) =>
  jotaiStore.get(metadataStoreState.atomFamily(key)).current as Record<
    string,
    unknown
  >[];
const kindNamed = (name: string) =>
  jotaiStore
    .get(objectMetadataItemsSelector.atom)
    .find(({ nameSingular }) => nameSingular === name);

const VIEW: View = {
  id: 'v',
  name: 'Mine',
  icon: null,
  looks: 'table',
  ask: { kind: 'person', order: ['-name'] },
  columns: [{ field: 'stage', width: 90 }, { field: 'erased' }],
  groups: null,
  place: 1,
  owner: null,
};
const ENTRY: Entry = {
  id: 'e',
  name: null,
  icon: null,
  color: null,
  kind: null,
  target: null,
  address: null,
  folder: null,
  place: 0,
  member: null,
  takes_away: null,
  sort: 'folder',
};

beforeEach(() => void resetJotaiStore());

it('tells the screens who one is and what one may do', async () => {
  await fill(KNOWN);
  expect(jotaiStore.get(currentWorkspaceMemberState.atom)).toMatchObject({
    id: 'sven',
    name: { firstName: 'Sven', lastName: 'Säljare' },
    locale: 'sv-SE',
  });
  const flags = () =>
    jotaiStore.get(currentUserWorkspaceState.atom)?.permissionFlags;
  expect(flags()).not.toContain(PermissionFlagType.DATA_MODEL);
  await fill(mayChange('field'));
  expect(flags()).toContain(PermissionFlagType.DATA_MODEL);
});

it('knows a kind by its name, and what one may not write', async () => {
  await fill(KNOWN);
  const person = kindNamed('person');
  expect(person).toMatchObject({ id: 'person', namePlural: 'people' });
  expect(person?.fields.map(({ id }) => id)).not.toContain('person.key');
  expect(person?.updatableFields.map(({ name }) => name)).toEqual([
    'company',
    'stage',
  ]);
  expect(person?.fields.find(({ name }) => name === 'stage')).toMatchObject({
    defaultValue: 'new',
    options: [{ value: 'new', label: 'Ny' }],
  });
});

it('leads both ways between two kinds', async () => {
  await fill(KNOWN);
  const link = (kind: string, field: string) =>
    kindNamed(kind)?.fields.find(({ name }) => name === field)?.relation;
  expect(link('person', 'company')).toMatchObject({
    type: 'MANY_TO_ONE',
    targetFieldMetadata: { id: 'company.people' },
  });
  expect(link('company', 'people')).toMatchObject({
    type: 'ONE_TO_MANY',
    targetFieldMetadata: { id: 'person.company' },
  });
});

it('gives a kind without a view a list, and leaves out columns that are gone', async () => {
  await fill({ ...KNOWN, views: [VIEW] });
  expect(kept('views').map(({ id }) => id)).toEqual(['all.company', 'v']);
  expect(
    kept('viewFields').filter(({ viewId }) => viewId === 'v'),
  ).toMatchObject([{ fieldMetadataId: 'person.stage', size: 90 }]);
  expect(kept('viewSorts')).toMatchObject([
    { fieldMetadataId: 'person.name', direction: 'DESC' },
  ]);
});

it('shows the kinds in the menu until somebody has arranged one', async () => {
  const types = () =>
    kept('navigationMenuItems').map(({ type, userWorkspaceId }) => [
      type,
      userWorkspaceId,
    ]);
  const mine: Entry = {
    ...ENTRY,
    id: 'f',
    sort: 'record',
    member: { id: 'sven', name: 'Sven' },
    target: { id: 'v', kind: 'view', name: 'Mine' },
  };
  await fill({ ...KNOWN, entries: [mine] });
  expect(types()).toEqual([
    ['OBJECT', undefined],
    ['OBJECT', undefined],
    ['VIEW', 'sven'],
  ]);
  await fill({
    ...KNOWN,
    entries: [mine, { ...ENTRY, sort: 'address', address: '/inbox' }],
  });
  expect(types()).toEqual([
    ['VIEW', 'sven'],
    ['LINK', undefined],
  ]);
});

it('asks once whether the session has ended, however many hear of it, and then shows the page where one signs in', async () => {
  await fill(KNOWN);
  const no = new Refused({ code: 'signed-out', sentence: 'Sign in first.' });
  const stop = jest.fn();
  const watch = jest
    .spyOn(scope, 'watch')
    .mockImplementation((_ask, _show, sorry) => {
      setTimeout(() => sorry?.(no));
      return stop;
    });
  const act = jest.spyOn(scope, 'act').mockRejectedValue(no);

  start();
  await waitFor(() => expect(jotaiStore.get(standingState.atom)).toBe('out'));

  expect(act).toHaveBeenCalledTimes(1);
  expect(stop).toHaveBeenCalledTimes(watch.mock.calls.length);
  expect(jotaiStore.get(currentWorkspaceMemberState.atom)).toBeNull();
  jest.restoreAllMocks();
});

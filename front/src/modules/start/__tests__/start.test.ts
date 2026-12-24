import { waitFor } from '@testing-library/react';
import { Refused, scope } from 'scope';

import { currentUserWorkspaceState } from '@/auth/states/currentUserWorkspaceState';
import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { navigationMenuItemsState } from '@/navigation-menu-item/common/states/navigationMenuItemsState';
import { type Entry, type View } from '@/start/arrangement';
import { fill, start } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { viewsState } from '@/views/states/viewsState';
import { standingState } from '~/areas/signin/standing';
import { KNOWN, mayChange } from '~/testing/known';
import { PermissionFlagType } from '~/types/old';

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

it('gives a kind without a view a list, and leaves out columns that are gone', async () => {
  await fill({ ...KNOWN, views: [VIEW] });
  const [own, mine] = jotaiStore.get(viewsState.atom);
  expect(own).toMatchObject({ id: 'all.company', kind: 'company' });
  expect(mine).toMatchObject({ id: 'v', kind: 'person', columns: ['stage'] });
});

it('leaves out a view that sorts out by what somebody may not see', async () => {
  const where = { all: [{ field: 'stage', is: 'new' }, { field: 'owed', from: 1 }] };
  await fill({
    ...KNOWN,
    views: [
      { ...VIEW, id: 'open', ask: { kind: 'person', where: where.all[0] } },
      { ...VIEW, id: 'closed', ask: { kind: 'person', where } },
    ],
  });
  expect(jotaiStore.get(viewsState.atom).map(({ id }) => id)).toEqual([
    'all.company',
    'open',
  ]);
});

it('shows the kinds in the menu until somebody has arranged one', async () => {
  const types = () =>
    jotaiStore
      .get(navigationMenuItemsState.atom)
      .map(({ type, userWorkspaceId }) => [type, userWorkspaceId]);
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

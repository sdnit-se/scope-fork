import { matchRoutes } from 'react-router-dom';
import { getSettingsPath } from 'twenty-shared/utils';

import { createWorkspaceRouteObjects } from '@/app/routing/utils/createWorkspaceRouteObjects';
import { settingsSections } from '@/settings/hooks/useSettingsNavigationItems';
import { PermissionFlagType } from '~/types/old';

const may = (all: boolean) =>
  Object.fromEntries(
    Object.values(PermissionFlagType).map((flag) => [flag, all]),
  ) as Record<PermissionFlagType, boolean>;
const lines = (all: boolean) =>
  settingsSections(may(all)).flatMap(({ items }) =>
    items.filter(({ isHidden }) => !isHidden),
  );

it('leads to a page with every line', () => {
  const routes = createWorkspaceRouteObjects();
  const nowhere = lines(true)
    .flatMap(({ path }) => (path === undefined ? [] : getSettingsPath(path)))
    .filter(
      (address) =>
        matchRoutes(routes, address)?.at(-1)?.route.path?.includes('*') !==
          undefined &&
        (matchRoutes(routes, address) ?? []).at(-1)?.route.path?.includes('*'),
    );

  expect(nowhere).toEqual([]);
});

it('shows what is their own to whoever may nothing more, and no two lines alike', () => {
  const [few, all] = [false, true].map((right) =>
    lines(right).map(({ label }) => label),
  );

  expect(few).toEqual(expect.arrayContaining(['Profile', 'Experience']));
  expect(few).not.toContain('Members');
  expect(all).toEqual(expect.arrayContaining([...few, 'Members']));
  expect(new Set(all).size).toBe(all.length);
});

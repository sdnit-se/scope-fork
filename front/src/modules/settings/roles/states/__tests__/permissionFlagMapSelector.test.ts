import { permissionFlagMapSelector } from '@/settings/roles/states/permissionFlagMapSelector';
import { fill } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { mayChange } from '~/testing/known';
import { PermissionFlagType } from '~/types/old';

it('lets nobody do anything until it is known who they are, and then what they may and no more', async () => {
  resetJotaiStore();
  const may = () => jotaiStore.get(permissionFlagMapSelector.atom);
  expect(Object.keys(may()).sort()).toEqual(
    Object.values(PermissionFlagType).sort(),
  );
  expect(Object.values(may())).not.toContain(true);

  await fill(mayChange('page'));
  expect(may()).toMatchObject({
    LAYOUTS: true,
    ROLES: false,
    WORKSPACE: false,
  });
});

import { currentUserWorkspaceState } from '@/auth/states/currentUserWorkspaceState';
import { createAtomSelector } from '@/ui/utilities/state/jotai/utils/createAtomSelector';
import { buildRecordFromKeysWithSameValue } from '~/utils/array/buildRecordFromKeysWithSameValue';
import { isDeeplyEqual } from '~/utils/isDeeplyEqual';
import { PermissionFlagType } from '~/generated-metadata/graphql';

export const permissionFlagMapSelector = createAtomSelector<
  Record<PermissionFlagType, boolean>
>({
  key: 'permissionFlagMapSelector',
  areEqual: isDeeplyEqual,
  get: ({ get }) => {
    const permissionFlagMap = buildRecordFromKeysWithSameValue(
      Object.values(PermissionFlagType),
      false,
    );

    for (const permissionFlag of get(currentUserWorkspaceState)
      ?.permissionFlags ?? []) {
      permissionFlagMap[permissionFlag] = true;
    }

    return permissionFlagMap;
  },
});

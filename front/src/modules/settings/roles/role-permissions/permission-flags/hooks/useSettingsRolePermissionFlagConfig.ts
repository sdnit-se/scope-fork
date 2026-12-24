import { type SettingsRolePermissionsSettingPermission } from '@/settings/roles/role-permissions/permission-flags/types/SettingsRolePermissionsSettingPermission';
import { t } from '@lingui/core/macro';
import { useMemo } from 'react';
import {
  IconApps,
  IconCreditCard,
  IconHierarchy,
  IconKey,
  IconAppWindow,
  IconLock,
  IconCode,
  IconSettings,
  IconShield,
  IconSpy,
  IconUsers,
} from 'twenty-ui/icon';
import { PermissionFlagType } from '~/generated-metadata/graphql';

type UseSettingsRolePermissionFlagConfigParams = {
  assignmentCapabilities?: {
    canBeAssignedToUsers?: boolean;
    canBeAssignedToApiKeys?: boolean;
  };
};

export const useSettingsRolePermissionFlagConfig = ({
  assignmentCapabilities,
}: UseSettingsRolePermissionFlagConfigParams = {}): SettingsRolePermissionsSettingPermission[] => {
  const { canBeAssignedToUsers = false, canBeAssignedToApiKeys = false } =
    assignmentCapabilities ?? {};

  const hasAssignmentCapabilities = assignmentCapabilities !== undefined;

  return useMemo(() => {
    const allPermissions: SettingsRolePermissionsSettingPermission[] = [
      {
        key: PermissionFlagType.API_KEYS_AND_WEBHOOKS,
        name: t`Developers`,
        description: t`Manage API keys, webhooks, and apps`,
        Icon: IconCode,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.WORKSPACE,
        name: t`Workspace`,
        description: t`Set global workspace preferences`,
        Icon: IconSettings,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.WORKSPACE_MEMBERS,
        name: t`Users`,
        description: t`Add or remove users`,
        Icon: IconUsers,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.ROLES,
        name: t`Roles`,
        description: t`Define user roles and access levels`,
        Icon: IconLock,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.DATA_MODEL,
        name: t`Data Model`,
        description: t`Edit data structure and fields`,
        Icon: IconHierarchy,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.SECURITY,
        name: t`Security`,
        description: t`Manage security policies`,
        Icon: IconKey,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.SSO_BYPASS,
        name: t`SSO Bypass`,
        description: t`Enable bypass options`,
        Icon: IconShield,
        isRelevantForApiKeys: false,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.IMPERSONATE,
        name: t`Impersonate`,
        description: t`Impersonate workspace users`,
        Icon: IconSpy,
        isRelevantForApiKeys: false,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.APPLICATIONS,
        name: t`Workspace Apps`,
        description: t`Install and manage workspace apps`,
        Icon: IconApps,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.LAYOUTS,
        name: t`Layouts`,
        description: t`Customize page layouts and UI structure`,
        Icon: IconAppWindow,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.BILLING,
        name: t`Billing`,
        description: t`Manage billing and subscriptions`,
        Icon: IconCreditCard,
        isRelevantForApiKeys: false,
        isRelevantForUsers: true,
      },
    ];

    const canBeAssignedOnlyToApiKeys =
      canBeAssignedToApiKeys && !canBeAssignedToUsers;

    const canBeAssignedOnlyToUsers =
      canBeAssignedToUsers && !canBeAssignedToApiKeys;

    return allPermissions.filter((permission) => {
      if (hasAssignmentCapabilities) {
        if (canBeAssignedOnlyToApiKeys && !permission.isRelevantForApiKeys) {
          return false;
        }

        if (canBeAssignedOnlyToUsers && !permission.isRelevantForUsers) {
          return false;
        }
      }

      return true;
    });
  }, [hasAssignmentCapabilities, canBeAssignedToUsers, canBeAssignedToApiKeys]);
};

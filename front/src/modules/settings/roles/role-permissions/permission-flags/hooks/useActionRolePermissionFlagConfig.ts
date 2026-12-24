import { type SettingsRolePermissionsSettingPermission } from '@/settings/roles/role-permissions/permission-flags/types/SettingsRolePermissionsSettingPermission';
import { t } from '@lingui/core/macro';
import { useMemo } from 'react';
import {
  IconApps,
  IconCalendarEvent,
  IconDownload,
  IconFileExport,
  IconFileImport,
  IconFileUpload,
  IconMail,
  IconTable,
  IconUser,
} from 'twenty-ui/icon';
import { PermissionFlagType } from '~/generated-metadata/graphql';

type UseActionRolePermissionFlagConfigParams = {
  assignmentCapabilities?: {
    canBeAssignedToUsers?: boolean;
    canBeAssignedToApiKeys?: boolean;
  };
};

export const useActionRolePermissionFlagConfig = ({
  assignmentCapabilities,
}: UseActionRolePermissionFlagConfigParams = {}): SettingsRolePermissionsSettingPermission[] => {
  const { canBeAssignedToUsers = false, canBeAssignedToApiKeys = false } =
    assignmentCapabilities ?? {};

  const hasAssignmentCapabilities = assignmentCapabilities !== undefined;

  return useMemo(() => {
    const allPermissions: SettingsRolePermissionsSettingPermission[] = [
      {
        key: PermissionFlagType.UPLOAD_FILE,
        name: t`Upload Files`,
        description: t`Allow uploading files and attachments`,
        Icon: IconFileUpload,
        isToolPermission: true,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.DOWNLOAD_FILE,
        name: t`Download Files`,
        description: t`Allow downloading files and attachments`,
        Icon: IconDownload,
        isToolPermission: true,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.SEND_EMAIL_TOOL,
        name: t`Send Email`,
        description: t`Send emails via connected accounts`,
        Icon: IconMail,
        isToolPermission: true,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.CREATE_CALENDAR_EVENT_TOOL,
        name: t`Create Calendar Event`,
        description: t`Create calendar events via connected accounts`,
        Icon: IconCalendarEvent,
        isToolPermission: true,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.IMPORT_CSV,
        name: t`Import CSV`,
        description: t`Allow importing data from CSV files`,
        Icon: IconFileImport,
        isToolPermission: true,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.EXPORT_CSV,
        name: t`Export CSV`,
        description: t`Allow exporting data to CSV files`,
        Icon: IconFileExport,
        isToolPermission: true,
        isRelevantForApiKeys: true,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.CONNECTED_ACCOUNTS,
        name: t`User Apps`,
        description: t`Manage own app preferences and accounts`,
        Icon: IconApps,
        isToolPermission: true,
        isRelevantForApiKeys: false,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.PROFILE_INFORMATION,
        name: t`Edit Profile`,
        description: t`Edit own profile information`,
        Icon: IconUser,
        isToolPermission: true,
        isRelevantForApiKeys: false,
        isRelevantForUsers: true,
      },
      {
        key: PermissionFlagType.VIEWS,
        name: t`Manage Views`,
        description: t`Create, edit, and delete workspace views`,
        Icon: IconTable,
        isToolPermission: true,
        isRelevantForApiKeys: true,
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

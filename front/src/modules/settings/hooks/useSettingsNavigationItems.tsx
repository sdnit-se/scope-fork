import { SettingsPath } from 'twenty-shared/types';

import { useAuth } from '@/auth/hooks/useAuth';
import { permissionFlagMapSelector } from '@/settings/roles/states/permissionFlagMapSelector';
import { type NavigationDrawerItemModifier } from '@/ui/navigation/navigation-drawer/types/NavigationDrawerItemModifier';
import { type NavigationDrawerItemIndentationLevel } from '@/ui/navigation/navigation-drawer/types/NavigationDrawerItemIndentationLevel';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { t } from '@lingui/core/macro';
import {
  IconAppWindow,
  IconCode,
  IconColorSwatch,
  type IconComponent,
  IconDoorEnter,
  IconHierarchy,
  IconMailCog,
  IconMessageCircle,
  IconSettings2,
  IconUserCircle,
  IconUsers,
} from 'twenty-ui/icon';
import { PermissionFlagType } from '~/generated-metadata/graphql';
import { areas } from '~/areas/all';
import { type SettingsLine } from '~/areas/area';
import { SETTINGS } from '~/areas/routes';
import { word } from '~/areas/word';

export type SettingsNavigationSection = {
  label: string;
  items: SettingsNavigationItem[];
};

export type SettingsNavigationItem = {
  label: string;
  path?: SettingsPath;
  onClick?: () => void;
  Icon: IconComponent;
  indentationLevel?: NavigationDrawerItemIndentationLevel;
  matchSubPages?: boolean;
  isHidden?: boolean;
  subItems?: SettingsNavigationItem[];
  modifier?: NavigationDrawerItemModifier;
};

const useSettingsNavigationItems = (): SettingsNavigationSection[] => {
  const { signOut } = useAuth();
  const permissionFlagMap = useAtomStateValue(permissionFlagMapSelector);
  const areaLines = (within: SettingsLine['group']) =>
    areas.flatMap(({ settings = [], addresses = [] }) =>
      settings
        .filter(({ group }) => group === within)
        .map(({ label, Icon, address }): SettingsNavigationItem => {
          const may = addresses.find((one) => one.address === address)?.may;

          return {
            label: word(label),
            path: address.slice(SETTINGS.length) as SettingsPath,
            Icon,
            isHidden: may !== undefined && !permissionFlagMap[may],
          };
        }),
    );

  return [
    {
      label: t`User`,
      items: [
        {
          label: t`Profile`,
          path: SettingsPath.ProfilePage,
          Icon: IconUserCircle,
        },
        {
          label: t`Experience`,
          path: SettingsPath.Experience,
          Icon: IconColorSwatch,
        },
        {
          label: t`Mail sorting`,
          path: SettingsPath.MailSorting,
          Icon: IconMailCog,
          isHidden: !permissionFlagMap[PermissionFlagType.CONNECTED_ACCOUNTS],
        },
        ...areaLines('user'),
      ],
    },
    {
      label: t`Workspace`,
      items: [
        {
          label: t`General`,
          path: SettingsPath.General,
          Icon: IconSettings2,
          isHidden: !permissionFlagMap[PermissionFlagType.WORKSPACE],
        },
        {
          label: t`Data model`,
          path: SettingsPath.Objects,
          Icon: IconHierarchy,
          isHidden: !permissionFlagMap[PermissionFlagType.DATA_MODEL],
        },
        {
          label: t`Layout`,
          path: SettingsPath.Layout,
          Icon: IconAppWindow,
          isHidden: !permissionFlagMap[PermissionFlagType.LAYOUTS],
        },
        {
          label: t`Members`,
          path: SettingsPath.WorkspaceMembersPage,
          Icon: IconUsers,
          isHidden: !permissionFlagMap[PermissionFlagType.WORKSPACE_MEMBERS],
        },
        {
          label: t`Developers`,
          path: SettingsPath.Developers,
          Icon: IconCode,
          isHidden:
            !permissionFlagMap[PermissionFlagType.API_KEYS_AND_WEBHOOKS],
        },
        {
          label: t`Communication`,
          path: SettingsPath.WorkspaceCommunications,
          Icon: IconMessageCircle,
          isHidden: !permissionFlagMap[PermissionFlagType.WORKSPACE],
        },
        ...areaLines('workspace'),
      ],
    },
    {
      label: t`Other`,
      items: [
        {
          label: t`Logout`,
          onClick: signOut,
          Icon: IconDoorEnter,
          matchSubPages: false,
        },
      ],
    },
  ];
};

export { useSettingsNavigationItems };

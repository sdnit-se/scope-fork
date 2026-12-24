import { SettingsPath } from 'twenty-shared/types';

import { signOut } from '~/areas/signin/doors';
import { permissionFlagMapSelector } from '@/settings/roles/states/permissionFlagMapSelector';
import { type NavigationDrawerItemModifier } from '@/ui/navigation/navigation-drawer/types/NavigationDrawerItemModifier';
import { type NavigationDrawerItemIndentationLevel } from '@/ui/navigation/navigation-drawer/types/NavigationDrawerItemIndentationLevel';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { t } from '@lingui/core/macro';
import {
  IconAppWindow,
  IconBrandGithub,
  IconCode,
  IconColorSwatch,
  type IconComponent,
  IconDoorEnter,
  IconHierarchy,
  IconSettings2,
  IconUserCircle,
  IconUsers,
} from 'twenty-ui/icon';
import { PermissionFlagType } from '~/types/old';
import { areas } from '~/areas/all';
import { type SettingsLine } from '~/areas/area';
import { SETTINGS } from '~/areas/routes';
import { word } from '~/areas/word';
import { SOURCE_URL } from '~/config';
import { openUrlInNewTab } from '~/utils/openUrlInNewTab';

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

/** The menu of Settings, for somebody with these rights. */
export const settingsSections = (
  permissionFlagMap: Record<PermissionFlagType, boolean>,
): SettingsNavigationSection[] => {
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
        ...areaLines('workspace'),
      ],
    },
    {
      label: t`Other`,
      items: [
        {
          label: t`Source code`,
          onClick: () => openUrlInNewTab(SOURCE_URL),
          Icon: IconBrandGithub,
          matchSubPages: false,
        },
        {
          label: t`Logout`,
          onClick: () => void signOut(),
          Icon: IconDoorEnter,
          matchSubPages: false,
        },
      ],
    },
  ];
};

export const useSettingsNavigationItems = () =>
  settingsSections(useAtomStateValue(permissionFlagMapSelector));

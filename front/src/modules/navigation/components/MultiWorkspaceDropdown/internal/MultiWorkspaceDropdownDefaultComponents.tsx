import { signOut } from '~/areas/signin/doors';
import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { supportChatState } from '@/client-config/states/supportChatState';
import { useOpenRecordInPreference } from '@/settings/experience/hooks/useOpenRecordInPreference';
import { SelectOptionIcon } from '@/ui/input/components/SelectOptionIcon';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { DEFAULT_WORKSPACE_LOGO } from '@/ui/navigation/navigation-drawer/constants/DefaultWorkspaceLogo';
import { OPEN_RECORD_IN_OPTIONS } from '@/navigation/constants/OpenRecordInOptions';
import { useColorScheme } from '@/workspace-member/hooks/useColorScheme';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { getWorkspaceAvatarColorSeed } from '@/workspace/utils/getWorkspaceAvatarColorSeed';
import { useLingui } from '@lingui/react/macro';
import { isNonEmptyString } from '@sniptt/guards';
import { Link } from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { LightIconButton } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';
import {
  IconDotsVertical,
  IconLogout,
  IconMessage,
  IconSettings,
  IconUserPlus,
} from 'twenty-ui/icon';
import { Avatar } from 'twenty-ui/primitives/data-display';
import { useIsMobile } from 'twenty-ui/utilities';
import { useNavigateSettings } from '~/hooks/useNavigateSettings';
import { getAbsoluteImageUrl } from '~/utils/image/getAbsoluteImageUrl';

export const MultiWorkspaceDropdownDefaultComponents = () => {
  const currentWorkspace = useAtomStateValue(currentWorkspaceState);
  const { t } = useLingui();
  const { colorScheme, colorSchemeList } = useColorScheme();
  const supportChat = useAtomStateValue(supportChatState);
  const isSupportChatConfigured =
    supportChat?.supportDriver === 'FRONT' &&
    isNonEmptyString(supportChat.supportFrontChatId);
  const { openRecordInPreference } = useOpenRecordInPreference();
  const navigateSettings = useNavigateSettings();
  const isMobile = useIsMobile();
  const canDisplaySidePanel = !isMobile;

  const handleSettings = () => {
    navigateSettings(SettingsPath.ProfilePage);
  };

  const handleSupport = () => {
    window.FrontChat?.('show');
  };

  return (
    <>
      <Dropdown.Header>
        <Avatar
          imageProps={{ alt: '' }}
          name={currentWorkspace?.displayName || ''}
          colorSeed={getWorkspaceAvatarColorSeed(currentWorkspace?.displayName)}
          src={getAbsoluteImageUrl(
            currentWorkspace?.logo ?? DEFAULT_WORKSPACE_LOGO,
          )}
        />
        <Dropdown.Title>{currentWorkspace?.displayName}</Dropdown.Title>
        <DropdownRoot
          dropdownId="multi-workspace-dropdown-context-menu"
          type="menu"
        >
          <Dropdown.Trigger
            render={
              <LightIconButton
                size="sm"
                emphasis="subtle"
                aria-label={t`More options`}
              >
                <IconDotsVertical />
              </LightIconButton>
            }
          />
          <DropdownContent align="end">
            <Dropdown.Section>
              <Dropdown.ActionItem startIcon={<IconLogout />} onClick={() => void signOut()}>
                {t`Log out`}
              </Dropdown.ActionItem>
            </Dropdown.Section>
          </DropdownContent>
        </DropdownRoot>
      </Dropdown.Header>
      <Dropdown.Section>
        {isMobile && (
          <Dropdown.ActionItem
            startIcon={<IconSettings />}
            onClick={handleSettings}
          >
            {t`Settings`}
          </Dropdown.ActionItem>
        )}
        <Dropdown.ActionItem
          startIcon={
            <SelectOptionIcon
              Icon={colorSchemeList.find(({ id }) => id === colorScheme)?.icon}
            />
          }
          description={colorScheme}
          page="themes"
        >
          {t`Theme`}
        </Dropdown.ActionItem>
        {canDisplaySidePanel && (
          <Dropdown.ActionItem
            startIcon={
              <SelectOptionIcon
                Icon={OPEN_RECORD_IN_OPTIONS[openRecordInPreference].Icon}
              />
            }
            description={t(
              OPEN_RECORD_IN_OPTIONS[openRecordInPreference].label,
            )}
            page="open-record-in"
          >
            {t`Open in`}
          </Dropdown.ActionItem>
        )}
        <Dropdown.ActionItem
          render={
            <Link
              to={`${getSettingsPath(SettingsPath.WorkspaceMembersPage)}#invite`}
            />
          }
          startIcon={<IconUserPlus />}
        >
          {t`Invite user`}
        </Dropdown.ActionItem>
        {isSupportChatConfigured && (
          <Dropdown.ActionItem
            startIcon={<IconMessage />}
            onClick={handleSupport}
          >
            {t`Support`}
          </Dropdown.ActionItem>
        )}
      </Dropdown.Section>
    </>
  );
};

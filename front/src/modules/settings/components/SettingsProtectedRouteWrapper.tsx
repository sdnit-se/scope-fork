import { Trans } from '@lingui/react/macro';
import { type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';

import { useHasPermissionFlag } from '@/settings/roles/hooks/useHasPermissionFlag';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { WorkspaceRouteUnavailable } from '@/ui/layout/page/components/WorkspaceRouteUnavailable';
import { type PermissionFlagType } from '~/generated-metadata/graphql';

/** A page for those with the right to it. Others are sent to their profile, or told so in the panel. */
export const SettingsProtectedRouteWrapper = ({
  children,
  settingsPermission,
}: {
  children: ReactNode;
  settingsPermission: PermissionFlagType;
}) => {
  const isAllowed = useHasPermissionFlag(settingsPermission);
  const { type } = useWorkspaceSurface();
  if (isAllowed) return children;

  return type === 'side-panel' ? (
    <WorkspaceRouteUnavailable>
      <Trans>You don't have access to this settings page.</Trans>
    </WorkspaceRouteUnavailable>
  ) : (
    <Navigate to={getSettingsPath(SettingsPath.ProfilePage)} replace />
  );
};

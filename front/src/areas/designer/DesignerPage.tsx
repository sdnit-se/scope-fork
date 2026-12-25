import { styled } from '@linaria/react';
import { useEffect, useRef } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  useNavigationType,
} from 'react-router-dom';
import { themeCssVariables } from 'twenty-ui/theme';
import { useIsMobile } from 'twenty-ui/utilities';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { NavigationDrawerCollapseButton } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerCollapseButton';
import { useNavigationDrawerExpanded } from '@/ui/navigation/navigation-drawer/hooks/useNavigationDrawerExpanded';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

import { arrive, renamed, show } from './show';

const StyledPage = styled.div`
  display: flex;
  flex: 1;
  min-height: 0;
  min-width: 0;
`;

const StyledExpandSidebar = styled.div`
  padding: ${themeCssVariables.spacing[3]} ${themeCssVariables.spacing[1]};
`;

/** The screens for mail to many are in Svelte still. This gives them a place, an address and the colleague who writes. */
const DesignerPage = () => {
  const place = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const wentBack = useNavigationType() === 'POP';
  const navigate = useNavigate();
  const go = useRef(navigate);
  const member = useAtomStateValue(currentWorkspaceMemberState)?.id;
  const isSidebarExpanded = useNavigationDrawerExpanded();
  const isMobile = useIsMobile();
  const address = renamed(pathname);
  // At an address from before there is no place yet, only the way to the one of today.
  const isHere = address === pathname;

  useEffect(() => {
    go.current = navigate;
    arrive(address, wentBack);
  }, [address, navigate, wentBack]);

  useEffect(() => {
    if (place.current === null || member === undefined) return;

    return show(place.current, member, {
      to: (to, replace) => go.current(to, { replace }),
      back: () => go.current(-1),
    });
  }, [member, isHere]);

  if (!isHere) return <Navigate to={address} replace />;

  return (
    <StyledPage>
      {!isSidebarExpanded && !isMobile && (
        <StyledExpandSidebar>
          <NavigationDrawerCollapseButton direction="right" />
        </StyledExpandSidebar>
      )}
      <PageCardLayout header={null}>
        <div className="scope-mail" lang="sv" ref={place} />
      </PageCardLayout>
    </StyledPage>
  );
};

export default DesignerPage;

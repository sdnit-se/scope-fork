import { useState } from 'react';
import { createBrowserRouter, type Location } from 'react-router-dom';

import { DefaultLayout } from '@/app/components/DefaultLayout';
import { KnownGate } from '@/app/components/KnownGate';
import { MainAppLayoutWithSidePanel } from '@/app/components/MainAppLayoutWithSidePanel';
import { WorkspaceAppProviders } from '@/app/components/WorkspaceAppProviders';
import { WorkspaceRouteObjectsProvider } from '@/app/routing/components/WorkspaceRouteObjectsProvider';
import { createWorkspaceRouteObjects } from '@/app/routing/utils/createWorkspaceRouteObjects';
import { getWorkspaceRouteObjectsForSurface } from '@/app/routing/utils/getWorkspaceRouteObjectsForSurface';
import { leaveInputs } from '@/ui/input/hooks/useLeaveInput';
import { AppRouteErrorFallback } from '@/error-handler/components/AppRouteErrorFallback';

/** The page that somebody is on, and the one beside it, without the tab or the filters of either. */
const pagesAt = ({ pathname, search }: Pick<Location, 'pathname' | 'search'>) =>
  [pathname, new URLSearchParams(search).get('panel') ?? '']
    .map((page) => page.split(/[?#]/)[0])
    .join(' ');

/**
 * Has every open input left before its page goes, whatever leads away: the menu, which goes at the press before there is a click, the
 * browser's Back, or a key. The router tells this first, and only then the pages. Back is a press on nothing that could wait, so with
 * something in an input that cannot be read the page stays, and says so there. Whoever goes back once more lets go of it.
 */
export const leaveInputsWithPage = (
  router: Pick<
    ReturnType<typeof createBrowserRouter>,
    'state' | 'subscribe' | 'getBlocker'
  >,
) => {
  let at = pagesAt(router.state.location);
  router.getBlocker('open inputs', ({ historyAction, nextLocation }) => {
    const to = pagesAt(nextLocation);
    if (historyAction !== 'POP' || to === at) return false;
    if (!leaveInputs()) return true;
    at = to;

    return false;
  });
  router.subscribe(({ location }) => {
    const to = pagesAt(location);
    if (to === at) return;
    // The address follows the panel, which has closed by now or shows what has no address, such as the form for a new record. What is open in
    // that belongs to no page that goes.
    const isPanelAway = at.startsWith(to);
    at = to;
    if (!isPanelAway) leaveInputs();
  });
};

const createWorkspaceAppRouter = () => {
  const workspaceRouteObjects = createWorkspaceRouteObjects();

  const router = createBrowserRouter([
    {
      element: (
        <WorkspaceRouteObjectsProvider routeObjects={workspaceRouteObjects} />
      ),
      errorElement: <AppRouteErrorFallback />,
      children: [
        {
          element: <WorkspaceAppProviders />,
          children: [
            {
              element: <KnownGate />,
              children: [
                {
                  element: <DefaultLayout />,
                  children: [
                    {
                      element: <MainAppLayoutWithSidePanel />,
                      children: getWorkspaceRouteObjectsForSurface(
                        workspaceRouteObjects,
                        'main',
                      ),
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ]);
  leaveInputsWithPage(router);

  return router;
};

let latest: ReturnType<typeof createWorkspaceAppRouter> | undefined;

/** The program is begun before anybody knows who it is, and again after that. The router of the first time would go on hearing Back. */
export const useCreateWorkspaceAppRouter = () =>
  useState(() => {
    latest?.dispose();
    latest = createWorkspaceAppRouter();

    return latest;
  })[0];

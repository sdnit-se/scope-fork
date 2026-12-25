import { useStore } from 'jotai';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { type Location, useLocation, useNavigate } from 'react-router-dom';
import { isDefined, isSafeInternalPath } from 'twenty-shared/utils';

import { useWorkspaceRouteObjects } from '@/app/routing/components/WorkspaceRouteObjectsProvider';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { SIDE_PANEL_PATH_SEARCH_PARAM } from '@/side-panel/routing/constants/SidePanelPathSearchParam';
import { useCurrentSidePanelRoutedPath } from '@/side-panel/routing/hooks/useCurrentSidePanelRoutedPath';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';
import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';
import { isWorkspaceLocationAvailableOnSurface } from '@/app/routing/utils/isWorkspaceLocationAvailableOnSurface';

/** How many steps back in the browser lead to the page as it was before the panel opened. */
const besidesOf = (state: unknown) =>
  (state as { besides?: number } | null)?.besides ?? 0;

/**
 * Keeps the panel in the address. What opens in it is a step of its own in the browser, so that Back leads to what was there
 * before and not out of Scope. Whoever closes it, or goes back in it, goes back over those steps.
 */
export const SidePanelPathUrlSyncEffect = () => {
  const store = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(
    () => new URLSearchParams(location.search),
    [location.search],
  );
  const currentRoutedPath = useCurrentSidePanelRoutedPath();
  const { openRoutedPageInSidePanel } = useOpenRoutedPageInSidePanel();
  const { closeSidePanelMenu } = useSidePanelMenu();
  const routeObjects = useWorkspaceRouteObjects();

  const pathInUrl = searchParams.get(SIDE_PANEL_PATH_SEARCH_PARAM);
  // This is an effect-to-effect loop guard, not user-visible application state.
  const previousSyncStateRef = useRef<{
    pathInUrl: string | null;
    routedPath: string | null;
    keys: string[];
  } | null>(null);

  /** Where the page was when closing the panel, or going back in it, began to go back over the steps. */
  const leftRef = useRef<Location | null>(null);

  const goTo = useCallback(
    (
      nextSearchParams: URLSearchParams,
      isStep = false,
      hash = location.hash,
    ) => {
      const serializedSearchParams = nextSearchParams.toString();

      navigate(
        {
          pathname: location.pathname,
          search:
            serializedSearchParams.length > 0
              ? `?${serializedSearchParams}`
              : '',
          hash,
        },
        {
          replace: !isStep,
          state: isStep
            ? { ...location.state, besides: besidesOf(location.state) + 1 }
            : location.state,
          preventScrollReset: true,
        },
      );
    },
    [location.hash, location.pathname, location.state, navigate],
  );

  useEffect(() => {
    const previousSyncState = previousSyncStateRef.current;
    const pathInUrlChanged =
      previousSyncState === null || previousSyncState.pathInUrl !== pathInUrl;
    const routedPathChanged =
      previousSyncState === null ||
      previousSyncState.routedPath !== currentRoutedPath;

    const keys = store
      .get(sidePanelNavigationStackState.atom)
      .map(({ pageId }) => pageId);

    previousSyncStateRef.current = {
      pathInUrl,
      routedPath: currentRoutedPath,
      keys,
    };

    const asItIs = new URLSearchParams(searchParams);
    if (isDefined(currentRoutedPath)) {
      asItIs.set(SIDE_PANEL_PATH_SEARCH_PARAM, currentRoutedPath);
    } else {
      asItIs.delete(SIDE_PANEL_PATH_SEARCH_PARAM);
    }

    const left = leftRef.current;
    if (left !== null && left.key !== location.key) {
      leftRef.current = null;
      const isAsLeft =
        pathInUrl === currentRoutedPath && location.hash === left.hash;
      // That step is as old as the panel. The page stays in the tab that somebody has gone to since, and what they closed stays closed.
      if (left.pathname === location.pathname && !isAsLeft) {
        goTo(asItIs, false, left.hash);

        return;
      }
    }

    if (pathInUrlChanged) {
      const isValidPathInUrl =
        isDefined(pathInUrl) &&
        isSafeInternalPath(pathInUrl) &&
        isWorkspaceLocationAvailableOnSurface(
          routeObjects,
          'side-panel',
          pathInUrl,
        );

      if (isValidPathInUrl) {
        if (pathInUrl !== currentRoutedPath) {
          openRoutedPageInSidePanel({
            path: pathInUrl,
            // Each URL selection starts a fresh stack entry; only in-panel replace navigation inherits state
            resetNavigationStack: true,
          });
        }

        return;
      }

      if (isDefined(currentRoutedPath)) {
        void closeSidePanelMenu();
      }

      if (!isDefined(pathInUrl)) {
        return;
      }

      const nextSearchParams = new URLSearchParams(searchParams);
      nextSearchParams.delete(SIDE_PANEL_PATH_SEARCH_PARAM);
      goTo(nextSearchParams);

      return;
    }

    if (!routedPathChanged || pathInUrl === currentRoutedPath) {
      return;
    }

    const before = previousSyncState?.keys ?? [];
    const steps = besidesOf(location.state);
    const back = isDefined(currentRoutedPath)
      ? before.length - keys.length
      : steps;
    if (
      back > 0 &&
      back <= steps &&
      (keys.length === 0 || before.includes(keys[keys.length - 1]))
    ) {
      leftRef.current = location;
      void navigate(-back);

      return;
    }

    // Another tab of the same page is no step.
    goTo(
      asItIs,
      isDefined(currentRoutedPath) &&
        before[before.length - 1] !== keys[keys.length - 1],
    );
  }, [
    closeSidePanelMenu,
    currentRoutedPath,
    openRoutedPageInSidePanel,
    pathInUrl,
    goTo,
    location,
    navigate,
    routeObjects,
    searchParams,
    store,
  ]);

  return null;
};

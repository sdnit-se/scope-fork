import { lazy, useState } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';

import { DefaultLayout } from '@/app/components/DefaultLayout';
import { LazyRoute } from '@/app/components/LazyRoute';
import { MainAppLayoutWithSidePanel } from '@/app/components/MainAppLayoutWithSidePanel';
import { WorkspaceAppProviders } from '@/app/components/WorkspaceAppProviders';
import { WorkspaceRouteObjectsProvider } from '@/app/routing/components/WorkspaceRouteObjectsProvider';
import { createWorkspaceRouteObjects } from '@/app/routing/utils/createWorkspaceRouteObjects';
import { getWorkspaceRouteObjectsForSurface } from '@/app/routing/utils/getWorkspaceRouteObjectsForSurface';
import { AppRouteErrorFallback } from '@/error-handler/components/AppRouteErrorFallback';
import { MinimalMetadataGate } from '@/metadata-store/components/MinimalMetadataGate';
import { OnboardingPageLoader } from '@/onboarding/components/OnboardingPageLoader';
import { OnboardingTransitionOutlet } from '@/onboarding/components/OnboardingTransitionOutlet';
import { BlankLayout } from '@/ui/layout/page/components/BlankLayout';

const SignInUp = lazy(() =>
  import('~/pages/auth/SignInUp').then((module) => ({
    default: module.SignInUp,
  })),
);

const Authorize = lazy(() =>
  import('~/pages/auth/Authorize').then((module) => ({
    default: module.Authorize,
  })),
);

const createWorkspaceAppRouter = () => {
  const workspaceRouteObjects = createWorkspaceRouteObjects();

  return createBrowserRouter([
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
              element: <MinimalMetadataGate />,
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
            {
              element: <BlankLayout />,
              children: [
                {
                  element: <OnboardingTransitionOutlet />,
                  children: [AppPath.SignInUp, AppPath.Invite].map((path) => ({
                    path,
                    element: (
                      <LazyRoute fallback={<OnboardingPageLoader />}>
                        <SignInUp />
                      </LazyRoute>
                    ),
                  })),
                },
                {
                  path: AppPath.Authorize,
                  element: (
                    <LazyRoute>
                      <Authorize />
                    </LazyRoute>
                  ),
                },
              ],
            },
          ],
        },
      ],
    },
  ]);
};

export const useCreateWorkspaceAppRouter = () =>
  useState(createWorkspaceAppRouter)[0];

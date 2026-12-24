import { useState } from 'react';
import { createBrowserRouter } from 'react-router-dom';

import { DefaultLayout } from '@/app/components/DefaultLayout';
import { MainAppLayoutWithSidePanel } from '@/app/components/MainAppLayoutWithSidePanel';
import { WorkspaceAppProviders } from '@/app/components/WorkspaceAppProviders';
import { WorkspaceRouteObjectsProvider } from '@/app/routing/components/WorkspaceRouteObjectsProvider';
import { createWorkspaceRouteObjects } from '@/app/routing/utils/createWorkspaceRouteObjects';
import { getWorkspaceRouteObjectsForSurface } from '@/app/routing/utils/getWorkspaceRouteObjectsForSurface';
import { AppRouteErrorFallback } from '@/error-handler/components/AppRouteErrorFallback';
import { MinimalMetadataGate } from '@/metadata-store/components/MinimalMetadataGate';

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
          ],
        },
      ],
    },
  ]);
};

export const useCreateWorkspaceAppRouter = () =>
  useState(createWorkspaceAppRouter)[0];

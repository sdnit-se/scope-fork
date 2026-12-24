import { RouterProvider } from 'react-router-dom';

import { AppNavigatorProvider } from '@/app/components/AppNavigatorProvider';
import { useCreateWorkspaceAppRouter } from '@/app/hooks/useCreateWorkspaceAppRouter';
import { handleRouterError } from '@/error-handler/utils/handleRouterError';

export const WorkspaceApp = () => {
  const router = useCreateWorkspaceAppRouter();

  return (
    <AppNavigatorProvider router={router}>
      <RouterProvider
        useTransitions={false}
        router={router}
        onError={handleRouterError}
      />
    </AppNavigatorProvider>
  );
};

import { render, screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';

import { SettingsProtectedRouteWrapper } from '@/settings/components/SettingsProtectedRouteWrapper';
import { fill } from '@/start/start';
import { WorkspaceSurfaceContext } from '@/ui/layout/contexts/WorkspaceSurfaceContext';
import { resetJotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { Around } from '~/testing/Around';
import { KNOWN, mayChange } from '~/testing/known';
import { PermissionFlagType } from '~/types/old';

const open = (type: 'main' | 'side-panel') =>
  render(
    <Around address="/settings/access">
      <WorkspaceSurfaceContext.Provider
        value={{ type, instanceId: type, ownsRouteLocation: true }}
      >
        <Routes>
          <Route
            path="/settings/access"
            element={
              <SettingsProtectedRouteWrapper
                settingsPermission={PermissionFlagType.ROLES}
              >
                Who may what
              </SettingsProtectedRouteWrapper>
            }
          />
          <Route path="/settings/profile" element="My profile" />
        </Routes>
      </WorkspaceSurfaceContext.Provider>
    </Around>,
  );

beforeEach(() => void resetJotaiStore());

it('opens for whoever has the right', async () => {
  await fill(mayChange('rights'));
  open('main');
  expect(screen.getByText('Who may what')).toBeInTheDocument();
});

it('sends others to their profile', async () => {
  await fill(KNOWN);
  open('main');
  expect(await screen.findByText('My profile')).toBeInTheDocument();
});

it('says so in the panel, and stays', async () => {
  await fill(KNOWN);
  open('side-panel');
  expect(
    screen.getByText('Du har inte åtkomst till den här inställningssidan.'),
  ).toBeInTheDocument();
  expect(screen.queryByText('My profile')).not.toBeInTheDocument();
});

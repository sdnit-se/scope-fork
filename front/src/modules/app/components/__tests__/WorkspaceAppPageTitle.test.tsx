import { HelmetProvider } from '@dr.pogodin/react-helmet';
import { render, waitFor } from '@testing-library/react';

import { WorkspaceAppPageTitle } from '@/app/components/WorkspaceAppPageTitle';
import { fill } from '@/start/start';
import { Around } from '~/testing/Around';
import { KNOWN } from '~/testing/known';

it.each([
  ['/settings/members', 'Medlemmar - Inställningar'],
  ['/shebang/news', 'Nyheter'],
  ['/objects/companies', 'Scope'],
])('calls the tab at %s what the menu calls it', async (address, title) => {
  await fill(KNOWN);
  render(
    <HelmetProvider>
      <Around address={address}>
        <WorkspaceAppPageTitle />
      </Around>
    </HelmetProvider>,
  );

  await waitFor(() => expect(document.title).toBe(title));
});

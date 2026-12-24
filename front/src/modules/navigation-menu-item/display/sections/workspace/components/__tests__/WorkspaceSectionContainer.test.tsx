import { render, screen } from '@testing-library/react';

import { WorkspaceSectionContainer } from '@/navigation-menu-item/display/sections/workspace/components/WorkspaceSectionContainer';
import { Around } from '~/testing/Around';

it('stays when it is empty, so that something can be put in it', () => {
  render(
    <WorkspaceSectionContainer
      sectionTitle="Workspace"
      items={[]}
      rightIcon={<button>Add</button>}
    />,
    { wrapper: Around },
  );

  expect(screen.getByText('Workspace')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
});

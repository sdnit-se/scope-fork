import { render, screen } from '@testing-library/react';

import Notes from '@/activities/notes/Notes';
import { around, field, kind } from '@/records/__tests__/cell';

it('says that there are no notes to whoever may not see any, instead of loading for ever', () => {
  const application = kind('application', [field('name')]);
  const { World } = around([application]);
  render(
    <Notes
      block={{ id: 'b', type: 'notes' }}
      kind={application}
      row={{ id: 'a' }}
    />,
    { wrapper: World },
  );

  expect(screen.getByText('Inga anteckningar')).toBeVisible();
  expect(screen.queryByRole('textbox')).toBeNull();
});

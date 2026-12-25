import { render, screen } from '@testing-library/react';

import { around } from '@/records/__tests__/cell';
import { Text } from '~/areas/dashboards/Text';

it('shows what somebody has written there, and not how it is kept', () => {
  const { World } = around([]);
  const body = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        attrs: { indent: 0, textAlign: null },
        content: [{ type: 'text', text: 'Hej på er' }],
      },
    ],
  };
  render(<Text id="a" body={body} />, { wrapper: World });

  expect(screen.getByText('Hej på er')).toBeVisible();
});

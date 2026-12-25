import { fireEvent, screen } from '@testing-library/react';

import { field, open } from '@/records/__tests__/cell';

// Each of them is fetched when it is opened for the first time, so they stand in a file of their own.
it.each(['prose', 'money', 'date', 'time'] as const)('is left with Escape also before it has come, for %s', (type) => {
  const { left } = open(field('text', { type }), {});
  expect(screen.queryByRole('textbox')).toBeNull();
  fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
  expect(left).toEqual([{ by: 'cancel' }]);
});

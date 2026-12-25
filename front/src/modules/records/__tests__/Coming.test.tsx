import { fireEvent, screen } from '@testing-library/react';

import { field, open } from '@/records/__tests__/cell';

// A line so slow that none of them comes.
jest.mock('~/utils/soon', () => ({
  soon: (_: unknown, meanwhile: unknown) => () => meanwhile,
}));

it.each(['prose', 'money', 'date', 'time'] as const)(
  'is left with Escape also before it has come, for %s',
  (type) => {
    const { left } = open(field('text', { type }), {});
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
    expect(left).toEqual([{ by: 'cancel' }]);
  },
);

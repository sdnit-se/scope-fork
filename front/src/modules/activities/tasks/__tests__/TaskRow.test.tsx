import { render, screen } from '@testing-library/react';

import { TaskRow } from '@/activities/tasks/TaskRow';
import { around, field, kind } from '@/records/__tests__/cell';

it('says the day of a task where its reader is, and not where the browser is', () => {
  const { World } = around([kind('task', [field('title')])]);
  render(
    <TaskRow
      task={{ id: 't', title: 'Ring', due: '2026-12-31T23:00:00Z' }}
      isLast
      mayTick
    />,
    { wrapper: World },
  );

  expect(screen.getByText('1 jan. 2027')).toBeVisible();
});

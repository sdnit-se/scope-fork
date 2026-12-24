import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { NoteTile } from '@/activities/notes/NoteTile';
import { around, field, kind } from '@/records/__tests__/cell';

const show = (note: Record<string, unknown>) => {
  const choices = [{ is: 'call', words: 'Samtal' }];
  const { World } = around([
    kind('note', [field('title'), field('sort', { type: 'choice', choices })]),
  ]);
  const { container } = render(<NoteTile note={{ id: 'n', ...note }} />, {
    wrapper: World,
  });

  return container;
};

it('says when, who and what it was above all of the text, and gives it no title that is only the first line', () => {
  const card = show({
    title: 'She called',
    body: 'She called\n\nand wants **two**',
    sort: 'call',
    at: '2025-11-05T10:00:00Z',
    made_by: { id: 'm', name: 'Kim Lund' },
  });

  expect(card).toHaveTextContent(
    /^5 nov\w*\.? 2025 · Kim Lund · SamtalShe called and wants two$/i,
  );
});

it('shows the beginning of what is very long, and the rest when somebody asks', async () => {
  show({ body: Array.from({ length: 50 }, (_, n) => `line ${n}`).join('\n') });
  expect(screen.queryByText(/line 49/)).toBeNull();
  await userEvent.click(screen.getByText('Show all of it'));
  expect(screen.getByText(/line 49/)).toBeVisible();
});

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

it('says of a mail that was kept who wrote it, to whom and what came with it, and when nobody knows whether it went', () => {
  const card = show({
    heading: 'Email: Båten',
    title: 'Båten',
    body: [
      '**From:** Ola Ek \\<<ola@new.example>\\>\\',
      '**To:** <sven@example.test>, Eva Ö \\<<eva@example.test>\\>\\',
      '**Cc:** <kim@boats.example>\\',
      '**Sent:** 2026-12-21 09:00\\',
      '**Attachments (not stored):** offert\\_1.pdf (20 kB)\\',
      '**Logged from:** Gmail\n\n---\n\nHej\\',
      'Är den klar?',
    ].join('\n'),
    went: 'unsure',
  });

  expect(card).toHaveTextContent('Ola Ek → sven@example.test, Eva Ö, kim@boats.example');
  expect(card).toHaveTextContent('Bilagor, sparas inte: offert_1.pdf (20 kB)');
  expect(card).toHaveTextContent('Oklart om det gick iväg');
  expect(card).toHaveTextContent(/Hej Är den klar\?$/);
});

it('shows the beginning of what is very long, and the rest when somebody asks', async () => {
  show({ body: Array.from({ length: 50 }, (_, n) => `line ${n}`).join('\n') });
  expect(screen.queryByText(/line 49/)).toBeNull();
  await userEvent.click(screen.getByText('Visa allt'));
  expect(screen.getByText(/line 49/)).toBeVisible();
});

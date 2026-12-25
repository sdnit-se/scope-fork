import { act } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import { createRoot } from 'react-dom/client';

import { begin } from '@/start/begin';

const page = new DOMParser().parseFromString(
  fs.readFileSync(path.resolve(__dirname, '../../../../index.html'), 'utf8'),
  'text/html',
);
const root = () => {
  document.head.innerHTML = '';
  document.head.append(...page.head.querySelectorAll('style'));
  document.body.innerHTML = page.body.innerHTML;

  return document.getElementById('root')!;
};

it('says by itself that nobody answers, unseen at first and with a way to load again, for a start of which not even the first script came', () => {
  const said = root().querySelector('p')!;
  expect(said).toHaveTextContent('Scope går inte att nå.');
  expect(said).not.toBeVisible();
  expect(said.querySelector('a')).toHaveAttribute('href', '');
  expect(root().querySelector('script')).toBeNull();
});

it('is gone when the program has come, or says more itself', async () => {
  const place = root();
  await begin(async () => () => act(() => createRoot(place).render('Scope')));
  expect(place.innerHTML).toBe('Scope');
});

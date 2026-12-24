import { execFileSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { PermissionFlagType } from '~/generated-metadata/graphql';

const POND = '0a0b0c0d-0000-4000-800c-000000000007';
const FOLDER = join(__dirname, '../ponds');
const add = () => cpSync(join(__dirname, 'ponds'), FOLDER, { recursive: true });
const remove = () => rmSync(FOLDER, { recursive: true, force: true });

/** The program with the areas that have a folder at this moment. */
const start = () => {
  jest.resetModules();

  return require('./program') as typeof import('./program');
};
const show: typeof import('./program').show = (situation) =>
  start().show(situation);

/** What Vite puts in the program where the code asks for every area, as `vite build` does it. */
const built = (file: string) =>
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      `import { createServer } from 'vite';
       const vite = await createServer({ server: { middlewareMode: true, watch: null }, optimizeDeps: { noDiscovery: true, include: [] }, logLevel: 'error' });
       process.stdout.write((await vite.transformRequest('/src/areas/${file}')).code);
       await vite.close();`,
    ],
    {
      cwd: join(__dirname, '../../..'),
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'production' },
    },
  );

beforeEach(remove);
afterAll(remove);

it('is not there without its folder', async () => {
  const screen = await show({
    address: '/ponds/7',
    rights: [PermissionFlagType.WORKSPACE],
    selected: [POND],
  });

  expect(screen.queryByRole('link', { name: 'Allmänt' })).not.toBeNull();
  expect(document.body.textContent).not.toMatch(/pond|damm|djup/i);
  expect(built('all.ts')).not.toContain('ponds');
});

it('is there with it, in Swedish', async () => {
  add();
  const screen = await show({
    address: '/ponds/7',
    rights: [PermissionFlagType.WORKSPACE],
    selected: [POND],
  });

  await screen.findByRole('heading', { name: 'Det här är damm 7' });
  expect(
    screen.getByRole('link', { name: 'Dammar' }).getAttribute('href'),
  ).toBe('/settings/ponds');
  await screen.findByText('Djup: 3 m');

  screen.getByRole('button', { name: 'Fyll dammen' }).click();
  await screen.findByRole('heading', { name: `Det här är damm ${POND}` });

  expect(built('all.ts')).toContain('/src/areas/ponds/index.ts');
  expect(built('swedish.ts')).toContain('/src/areas/ponds/sv.json');
  // Whoever reads another language gets the English text, which no catalogue has.
  expect(built('ponds/Pond.tsx')).toContain('This is pond');
});

it('comes before an old page with the same address', async () => {
  add();
  const screen = await show({ address: '/inbox' });

  await screen.findByRole('heading', { name: 'Det här är damm none' });
});

it('opens beside a list only what says so', () => {
  add();
  const { opensBeside } = start();

  expect(opensBeside('/settings/ponds')).toBe(true);
  expect(opensBeside('/ponds/7')).toBe(false);
});

it('keeps out those without the right', async () => {
  add();
  const screen = await show({ address: '/settings/ponds' });

  expect(screen.queryByRole('link', { name: 'Dammar' })).toBeNull();
  expect(screen.queryByRole('heading', { name: /damm/ })).toBeNull();

  const other = await show({
    address: '/settings/ponds',
    rights: [PermissionFlagType.WORKSPACE],
  });

  await other.findByRole('heading', { name: 'Det här är damm none' });
});

it('shows a button only where it belongs', async () => {
  add();
  const none = await show({ address: '/ponds/7' });
  expect(none.queryByRole('button', { name: 'Fyll dammen' })).toBeNull();

  const two = await show({ address: '/ponds/7', selected: [POND, 'another'] });
  expect(two.queryByRole('button', { name: 'Fyll dammen' })).toBeNull();
});

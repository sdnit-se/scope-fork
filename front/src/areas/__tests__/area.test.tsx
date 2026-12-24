import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { generateMessageId } from '@lingui/message-utils/generateMessageId';
import { within } from '@testing-library/react/pure';

import { PermissionFlagType } from '~/generated-metadata/graphql';

declare global {
  // Where jest-glob.cjs looks for areas, if not among the real ones.
  var AREAS: string | undefined;
}

const POND = '0a0b0c0d-0000-4000-800c-000000000007';
const add = () => (globalThis.AREAS = __dirname);
const remove = () => (globalThis.AREAS = undefined);

/** The program with the areas there are at this moment. */
const start = () => {
  jest.resetModules();

  return require('./program') as typeof import('./program');
};
const show: typeof import('./program').show = (situation) =>
  start().show(situation);

type Screen = Awaited<ReturnType<typeof show>>;

const buttons = (screen: Screen, place: 'above the list' | 'in the menu') =>
  screen
    .queryAllByRole('group', { name: place })
    .map((group) => within(group).getByRole('button').ariaLabel);

beforeEach(add);
afterAll(remove);

it('is not there without its folder', async () => {
  remove();
  const screen = await show({
    address: '/ponds/7',
    rights: [PermissionFlagType.WORKSPACE],
    selected: [POND],
  });

  expect(screen.queryByRole('link', { name: 'Allmänt' })).not.toBeNull();
  expect(document.body.textContent).not.toMatch(/pond|damm|djup/i);
});

it('is there with it, in Swedish', async () => {
  const screen = await show({
    address: '/ponds/7',
    rights: [PermissionFlagType.WORKSPACE],
    selected: [POND],
  });

  await screen.findByRole('heading', { name: 'Det här är damm 7' });
  await screen.findByText('Djup: 3 m');

  const lines = screen.getAllByRole('link').map((link) => link.textContent);
  expect(lines.filter((line) => /damm|Allmänt/i.test(line ?? ''))).toEqual([
    'Min damm',
    'Allmänt',
    'Dammar',
  ]);
  expect(
    screen.getByRole('link', { name: 'Dammar' }).getAttribute('href'),
  ).toBe('/settings/ponds');

  const fill = screen.getByRole('button', { name: 'Fyll dammen' });
  expect(fill.querySelector('.tabler-icon-bolt')).not.toBeNull();
  fill.click();
  await screen.findByRole('heading', { name: `Det här är damm ${POND}` });

  // The old screens go on calling it what they did.
  const { word } = require('~/areas/word') as typeof import('~/areas/word');
  const { i18n } = require('@lingui/core') as typeof import('@lingui/core');
  expect([word('City'), i18n._(generateMessageId('City'))]).toEqual([
    'Ort',
    'Stad',
  ]);
});

it.each(['/inbox', '/settings/general', '/objects/ponds', '/page/ponds'])(
  'comes before what the old program has at %s',
  async (address) => {
    const screen = await show({ address });

    await screen.findByRole('heading', { name: 'Det här är damm none' });
    expect(screen.getByRole('status').textContent).toBe('stays');
  },
);

it('opens beside a list only what says so', () => {
  const { opensBeside } = start();

  expect(opensBeside('/settings/ponds')).toBe(true);
  expect(opensBeside('/ponds/7')).toBe(false);
});

it('keeps out those without the right', async () => {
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
  const everywhere = 'Räkna dammarna';
  const withKind = ['Gräv en damm', everywhere];

  const one = await show({ address: '/ponds/7', selected: [POND] });
  expect(buttons(one, 'above the list')).toEqual(['Fyll dammen', ...withKind]);
  expect(buttons(one, 'in the menu')).toEqual(['Töm dammen']);
  // Of those above the list, only the one that has a text shows it.
  expect(
    one
      .getAllByRole('group', { name: 'above the list' })
      .map(({ textContent }) => textContent),
  ).toEqual(['Fyll', '', '']);
  // Above a page that stands by itself there is no kind and no record.
  expect(
    within(one.getByRole('banner'))
      .getAllByRole('button')
      .map(({ ariaLabel }) => ariaLabel)
      .filter((label) => label !== everywhere),
  ).toEqual([]);

  const two = await show({ address: '/ponds/7', selected: [POND, 'another'] });
  expect(buttons(two, 'above the list')).toEqual(withKind);

  const none = await show({ address: '/ponds/7' });
  expect(buttons(none, 'above the list')).toEqual(withKind);
  expect(buttons(none, 'in the menu')).toEqual([]);

  const person = await show({
    address: '/ponds/7',
    kind: 'person',
    selected: [POND],
  });
  expect(buttons(person, 'above the list')).toEqual(withKind);
});

// Jest reads the folders in its own way. Here Vite does it, as for a build, with this folder in the place of the real one.
it('is found by Vite', () => {
  const found = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      `import { readFileSync } from 'node:fs';
       import { createServer } from 'vite';
       const here = '/src/areas/__tests__/';
       const vite = await createServer({
         server: { middlewareMode: true, watch: null }, optimizeDeps: { noDiscovery: true, include: [] }, logLevel: 'error',
         plugins: [{
           name: 'invented-areas', enforce: 'pre',
           resolveId: (id) => id.startsWith(here) ? process.cwd() + id : undefined,
           load: (id) => /__tests__.(all|swedish).ts$/.test(id) ? readFileSync(id.replace('__tests__/', ''), 'utf8') : undefined,
         }],
       });
       const { areas } = await vite.ssrLoadModule(here + 'all.ts');
       const { swedish } = await vite.ssrLoadModule(here + 'swedish.ts');
       const page = (await vite.transformRequest(here + 'ponds/Pond.tsx')).code;
       process.stdout.write('\\n' + JSON.stringify({ areas, swedish: Object.values(swedish({})), page }));
       await vite.close();`,
    ],
    {
      cwd: join(__dirname, '../../..'),
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'production' },
    },
  );
  const { areas, swedish, page } = JSON.parse(
    found.split('\n').find((line) => line.startsWith('{"areas"')) ?? '',
  );

  expect(areas).toHaveLength(1);
  expect(areas[0].addresses[0].address).toBe('/ponds/:id');
  expect(swedish).toContain('Fyll dammen');
  // Whoever reads another language gets the English text, which no catalogue has.
  expect(page).toContain('This is pond');
});

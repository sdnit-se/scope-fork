import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  BY_NAME,
  comesTo,
  type Holding,
  instead,
  isReader,
  roleOf,
  WORKS,
} from '~/areas/colleagues/access';

const held = (id: string, member: string, role: string) =>
  ({ id, member: { id: member, name: null }, role }) as Holding;

const HOLDINGS = [
  held('1', 'sven', 'seller'),
  held('2', 'sven', BY_NAME),
  held('3', 'nils', 'newcomer'),
];

it('knows who waits, and that what is given by name is no role in place of another', () => {
  expect(roleOf('sven', HOLDINGS)).toBe('seller');
  expect(roleOf('nils', HOLDINGS)).toBeNull();
  expect(isReader('sven', HOLDINGS)).toBe(true);
});

it('gives one role in place of every other, and is refused when somebody was faster', () => {
  const [away, made, ...more] = instead('sven', 'admin', HOLDINGS);
  expect(more).toEqual([]);
  expect(away).toEqual({
    kind: 'holds',
    id: '1',
    trash: true,
    from: { trashed_at: null },
  });
  expect(made).toMatchObject({
    make: true,
    set: { member: 'sven', role: 'admin' },
  });
});

it('reads what a role comes to from what the server goes by', () => {
  const seller = {
    name: 'seller',
    words: 'Seller',
    all: false,
    // To test a mail to many is not to send it to customers.
    does: ['mailing.test', 'mailing.write'],
    kinds: ['company', 'person', 'deal'].map((kind) => ({
      kind,
      may: ['see', 'change'],
      hidden: kind === 'company' ? ['invoiced_this_year'] : [],
    })),
  };
  expect(Object.values(comesTo(seller))).toEqual([
    true,
    true,
    false,
    false,
    false,
    false,
  ]);
});

it('has plain words for everything that a role is given by name', () => {
  const server = join(__dirname, '../../../../../server');
  const given = globSync('*/rights.txt', { cwd: server }).flatMap((file) =>
    readFileSync(join(server, file), 'utf8')
      .split('\n')
      .filter((line) => /: .*\bdo\b/.test(line))
      .map((line) => line.split(/[ :]+/)[1]),
  );
  const said = Object.values(WORKS).flat();
  expect(given.length).toBeGreaterThan(50);
  expect(given.filter((name) => !said.includes(name))).toEqual([]);
});

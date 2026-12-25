import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import * as usual from '@ui/icon/providers/internal/UsualIcons';

it('has every icon that the program and the server name, so that no first page waits for all there are', () => {
  const root = join(__dirname, '../../../../../..');
  const named = globSync(['front/src/**/index.ts', 'server/*/*.blood'], {
    cwd: root,
  }).flatMap((file) => [
    ...(readFileSync(join(root, file), 'utf8').match(
      /(?<=['"])Icon[A-Z][A-Za-z0-9]+(?=['"])/g,
    ) ?? []),
  ]);

  expect(named.length).toBeGreaterThan(10);
  expect(named.filter((name) => !(name in usual))).toEqual([]);
});

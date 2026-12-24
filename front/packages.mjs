// Builds the packages and the types of the server, each only when something that it is made from has changed.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  globSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';

const root = `${import.meta.dirname}/`;

// Where the image is built there is no server beside this, and its types have been laid here already.
if (existsSync(`${root}../try`))
  execSync('../try types', { cwd: root, stdio: ['ignore', 2, 2] });

for (const from of ['packages/twenty-shared', 'packages/twenty-ui']) {
  const into = `${from}/dist`;
  const files = globSync(
    [
      'bun.lock',
      'tsconfig.base.json',
      `${from}/**`,
    ],
    {
      cwd: root,
      withFileTypes: true,
      exclude: ({ parentPath, name }) =>
        /\/(node_modules|dist)$/.test(`${parentPath}/${name}`),
    },
  )
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`)
    .sort();
  const hash = createHash('sha256');
  for (const file of files)
    hash.update(file.slice(root.length)).update(readFileSync(file));
  const now = hash.digest('hex');

  let before;
  try {
    before = readFileSync(`${root}${into}/.made-from`, 'utf8');
  } catch {}
  if (before === now) continue;

  console.error(`${into} is out of date and is made again`);
  rmSync(root + into, { recursive: true, force: true });
  execSync('bun run build', {
    cwd: root + from,
    stdio: ['ignore', 2, 2],
    // The tests come here with an environment of their own, and what is made then is also what `vite build` takes.
    env: { ...process.env, NODE_ENV: 'production' },
  });
  writeFileSync(`${root}${into}/.made-from`, now);
}

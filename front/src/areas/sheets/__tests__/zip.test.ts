import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { zipped } from '~/areas/sheets/zip';

it('makes an archive that another program opens', async () => {
  const parts: Uint8Array[] = [];
  const zip = zipped((bytes) => void parts.push(bytes));
  await zip.add('Företag.csv', 'Id,Namn\n1,Åsa\n');
  await zip.add('files/1/a.bin', new Uint8Array([0, 1, 255]));
  await zip.end();
  const place = mkdtempSync(join(tmpdir(), 'zip-'));
  try {
    writeFileSync(join(place, 'all.zip'), Buffer.concat(parts));
    const says = execFileSync(
      'python3',
      [
        '-c',
        'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(z.testzip(), z.namelist(), z.read("Företag.csv").decode())',
        join(place, 'all.zip'),
      ],
      { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf8' } },
    );
    expect(says).toContain(
      "None ['Företag.csv', 'files/1/a.bin'] Id,Namn\n1,Åsa",
    );
  } finally {
    rmSync(place, { recursive: true });
  }
});

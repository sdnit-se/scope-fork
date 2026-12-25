import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { i18n } from '@lingui/core';
import { Refused, scope, sentence } from 'scope';

import { words } from '~/areas/swedish';

const src = join(__dirname, '../..');

it('says whatever is refused in the language of the reader, without a page that thinks of it', async () => {
  i18n.loadAndActivate({ locale: 'sv-SE', messages: words });
  const gone = 'Scope går inte att nå. Försök igen.';

  // Neither a line that is gone nor a server that has something of its own to say.
  expect(sentence(new TypeError('Failed to fetch'))).toBe(gone);
  const no = new Refused({ code: 'forbidden', sentence: 'Your role may not change Companies.' });
  expect([no.message, sentence(no)]).toEqual(Array(2).fill('Din roll får inte ändra Företag.'));

  globalThis.fetch = jest.fn(async () => ({ ok: false, status: 409, json: async () => ({ code: 'busy', sentence: 'Scope cannot be reached. Try again.' }) })) as never;
  await expect(scope.act('inbox', {})).rejects.toThrow(gone);
});

it('has no page that says a refusal by itself, since it would say it in English or twice', () => {
  // The designer has words of its own for some of them, which say what becomes of a mail.
  const own = ['areas/designer/mail/store.ts'];
  const all = globSync('**/*.{ts,tsx,svelte}', { cwd: src }).filter((file) => !/__tests__|\.test\./.test(file) && !own.includes(file));

  expect(all.length).toBeGreaterThan(500);
  expect(all.filter((file) => /refusal\??\.sentence|\bword\((sentence\(|\w+\.message|sorry\b(?!\) \}))/.test(readFileSync(join(src, file), 'utf8')))).toEqual([]);
});

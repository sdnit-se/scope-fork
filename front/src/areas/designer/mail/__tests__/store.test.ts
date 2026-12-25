import { i18n } from '@lingui/core';
import { Refused, scope } from 'scope';

import { words } from '~/areas/swedish';

import { history, watchStart } from '../store.ts';

test('a refusal with a name in it is said in the language of the reader', async () => {
  i18n.loadAndActivate({ locale: 'sv-SE', messages: words });
  jest.spyOn(scope, 'act').mockRejectedValue(new Refused({ code: 'unknown', sentence: 'There is no kind of record called brand that you may see.' }));

  expect(await history('d')).toMatchObject({ ok: false, message: 'Det finns inget som heter varumärke som du får se.' });
});

test('the list of mails hears of all that their state goes by', async () => {
  const rows = { draft: [{ id: 'd', name: 'News', state: 'going' }] } as Record<string, object[]>;
  jest.spyOn(scope, 'call').mockImplementation((async (steps: { with: { kind: string } }[]) => ({
    answers: steps.map(({ with: { kind } }) => ({ rows: rows[kind] ?? [], rests: kind === 'draft' ? ['draft', 'mailed', 'letter', 'clock'] : [kind] })),
  })) as never);
  const watch = jest.spyOn(scope, 'watch').mockReturnValue(() => undefined);
  watchStart(() => undefined);

  expect((await watch.mock.lastCall?.[0]())?.rests).toEqual(expect.arrayContaining(['brand', 'design', 'mailed', 'letter', 'clock']));
});

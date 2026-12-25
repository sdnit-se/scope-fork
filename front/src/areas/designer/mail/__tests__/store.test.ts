import { i18n } from '@lingui/core';
import { Refused, scope } from 'scope';

import { words } from '~/areas/swedish';

import { history } from '../store.ts';

test('a refusal with a name in it is said in the language of the reader', async () => {
  i18n.loadAndActivate({ locale: 'sv-SE', messages: words });
  jest.spyOn(scope, 'act').mockRejectedValue(new Refused({ code: 'unknown', sentence: 'There is no kind of record called brand that you may see.' }));

  expect(await history('d')).toMatchObject({ ok: false, message: 'Det finns inget som heter varumärke som du får se.' });
});

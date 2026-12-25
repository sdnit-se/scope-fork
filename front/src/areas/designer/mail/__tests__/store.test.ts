import { i18n } from '@lingui/core';
import { Refused, scope } from 'scope';

import { words } from '~/areas/swedish';

import { duplicate, history, lists, watchOpen, watchStart } from '../store.ts';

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

test('a design counts the drafts that still change with it, and hears when one of them is sent', async () => {
  const row = { name: 'News', design: { id: 'l' }, content: { subject: '', preheader: '', sections: [] } };
  const rows = { draft: [{ ...row, id: 'a', state: 'draft' }, { ...row, id: 'b', state: 'sent' }, { ...row, id: 'c', state: 'scheduled' }], design: [{ id: 'l', name: 'Plain', content: {} }] } as Record<string, object[]>;
  jest.spyOn(scope, 'call').mockImplementation((async (steps: { with: { kind: string; trashed?: boolean } }[]) => ({
    answers: steps.map(({ with: { kind, trashed } }) => ({ rows: trashed ? [] : (rows[kind] ?? []), rests: [kind], name: 'Plain', content: {}, followers: [] })),
  })) as never);
  const watch = jest.spyOn(scope, 'watch').mockReturnValue(() => undefined);
  watchStart(() => undefined);

  expect(await watch.mock.lastCall?.[0]()).toMatchObject({ body: { designs: [{ usedBy: 1 }] } });

  watchOpen('design', 'l', () => undefined);

  expect((await watch.mock.lastCall?.[0]())?.rests).toContain('mailing');
});

test('a list that follows a view is counted without the groups that the view hides', async () => {
  const asks = { where: { field: 'email', empty: false } };
  jest.spyOn(scope, 'call').mockResolvedValue({
    answers: [
      { rows: [{ id: 'l', name: 'Customers', view: { id: 'v', name: 'Theirs' }, made_at: '2026-12-01' }] },
      { groups: [] },
      { rows: [{ id: 'v', ask: { kind: 'person', ...asks }, groups: { by: 'c_hired', shown: ['false'] } }] },
      { kinds: [{ name: 'person', fields: [{ name: 'c_hired', type: 'flag' }] }] },
    ],
  } as never);
  const act = jest.spyOn(scope, 'act').mockResolvedValue({ answer: { groups: [{ count: 3 }] } } as never);

  expect(await lists()).toMatchObject({ ok: true, body: [{ name: 'Customers', view: true, people: 3 }] });
  expect(act).toHaveBeenCalledWith('total', { kind: 'person', where: { all: [asks.where, { field: 'c_hired', is: [false] }] } });
});

test('a mail whose design is archived is not copied without its look', async () => {
  // A list does not say which design that is, but the mail itself does.
  jest.spyOn(scope, 'call').mockResolvedValue({ answers: [{ name: 'News', content: {}, look: {}, design: 'old', design_name: 'Autumn', used_by: 1, followers: [] }, { rows: [{ id: 'm', state: 'sent' }], rests: [] }] } as never);
  const make = jest.spyOn(scope, 'make').mockRejectedValue(new Refused({ code: 'unknown', field: 'design', sentence: 'What you chose for Design is gone, in the trash, or closed to you.' }));

  expect(await duplicate({ id: 'm', doc: { kind: 'email' } } as never, 'Copy of News')).toMatchObject({ ok: false, message: 'Designen Autumn är arkiverad, och kopian skulle tappa sitt utseende. Ta tillbaka designen från arkivet först.' });
  expect(make).toHaveBeenCalledWith('draft', expect.objectContaining({ name: 'Copy of News', design: 'old' }), expect.anything());
});

import { type Field, type Holds, type Kind } from 'scope';

import { type Known } from '@/start/start';

const field = (
  name: string,
  type: Holds,
  more: Partial<Field> = {},
): Field => ({
  name,
  words: name,
  type,
  one: false,
  needed: false,
  fixed: false,
  common: false,
  sets: true,
  ...more,
});

const kind = (name: string, words: string, fields: Field[]): Kind => ({
  name,
  words,
  single: words,
  label: 'name',
  may: ['see', 'make', 'change', 'trash'],
  fields: [
    ...fields,
    field('id', 'id', { common: true, sets: false }),
    field('made_at', 'time', { common: true, sets: false }),
  ],
});

const SVEN = {
  id: 'sven',
  given: 'Sven',
  family: 'Säljare',
  email: 'sven@scope.example.test',
  zone: 'Europe/Stockholm',
  title: null,
  language: 'sv-SE',
  look: null,
  size: null,
  opens: null,
  week: null,
  dates: null,
  times: null,
  numbers: null,
};

/** What the server says at the start of a small invented company, for tests that need the stores filled. */
export const KNOWN: Known = {
  me: {
    ...SVEN,
    pass: 'browser',
    waits: false,
    second: false,
    second_needed: false,
    company: 'Scope',
    told: null,
    rests: [],
  },
  members: [{ ...SVEN, left_at: null }],
  kinds: [
    kind('company', 'Companies', [
      field('name', 'text'),
      field('owner', 'link', { links: 'member' }),
      field('people', 'links', { links: 'person', sets: false }),
    ]),
    kind('person', 'People', [
      field('name', 'text', { sets: false, reads: ['given', 'family'] }),
      field('company', 'link', { links: 'company' }),
      field('stage', 'choice', {
        choices: [
          { is: 'new', words: 'New', usual: true },
          { is: 'gone', words: 'Gone', retired: true },
        ],
      }),
      field('key', 'secret'),
    ]),
    kind('member', 'Colleagues', [field('name', 'text', { sets: false })]),
  ],
  views: [],
  pages: [],
  entries: [],
};

/** The same with somebody who may change these kinds. */
export const mayChange = (...names: string[]): Known => ({
  ...KNOWN,
  kinds: [
    ...KNOWN.kinds,
    ...names.map((name) => kind(name, name, [field('name', 'text')])),
  ],
});

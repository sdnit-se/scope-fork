import { type ColleaguesRoleSums, type Row } from 'scope';

export type Person = Row<'member', 'name' | 'given' | 'email' | 'made_at'>;
export type Holding = Row<'holds', 'member' | 'role'>;

/** Given to people by name, beside the role that they have. */
export const BY_NAME = 'confidential';

/** Whoever has only come in, until somebody chooses. */
export const NEWCOMER = 'newcomer';

/** A right by name that is no operation: whoever writes a mail to many without it can only test it. */
export const TO_CUSTOMERS = 'mailing.customers';

const may = (role: ColleaguesRoleSums, kind: string, what: string) =>
  role.kinds.some((one) => one.kind === kind && one.may.includes(what));

/** What a role comes to, in the few lines that somebody goes by who gives one. It is read from what the server itself goes by. */
export const comesTo = (role: ColleaguesRoleSums) => ({
  'See customers, contacts and deals': ['company', 'person', 'deal'].every(
    (kind) => may(role, kind, 'see'),
  ),
  'Work with openings, applications and candidates': [
    'opening',
    'application',
  ].every((kind) => may(role, kind, 'change')),
  'See what has been invoiced': role.kinds.some(
    ({ kind, hidden }) =>
      kind === 'company' && !hidden.includes('invoiced_this_year'),
  ),
  'Send mail to many customers': role.all || role.does.includes(TO_CUSTOMERS),
  'Give others access and change settings': may(role, 'holds', 'make'),
});

/** The role that somebody has, or nothing for one who waits for one. */
export const roleOf = (person: string, holdings: Holding[]) =>
  holdings.find(
    ({ member, role }) =>
      member?.id === person && role !== BY_NAME && role !== NEWCOMER,
  )?.role ?? null;

export const isReader = (person: string, holdings: Holding[]) =>
  holdings.some(({ member, role }) => member?.id === person && role === BY_NAME);

/** Gives a role in place of every other. When somebody else was faster it is refused, since those are in the trash by then. */
export const instead = (person: string, role: string, holdings: Holding[]) => [
  ...holdings
    .filter(({ member, role }) => member?.id === person && role !== BY_NAME)
    .map(({ id }) => ({
      kind: 'holds',
      id,
      trash: true,
      from: { trashed_at: null },
    })),
  given(person, role),
];

export const given = (person: string, role: string) => ({
  kind: 'holds',
  id: crypto.randomUUID(),
  make: true,
  set: { member: person, role },
});

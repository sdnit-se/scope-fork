import { type ColleaguesRoleSums, type Row } from 'scope';

export type Person = Row<'member', 'name' | 'given' | 'email' | 'made_at'>;
export type Holding = Row<'holds', 'member' | 'role'>;

/** Given to people by name, beside the role that they have. */
export const BY_NAME = 'confidential';

/** Whoever has only come in, until somebody chooses. */
export const NEWCOMER = 'newcomer';

/** A right by name that is no operation: whoever writes a mail to many without it can only test it. */
export const TO_CUSTOMERS = 'mailing.customers';

/** What roles are given by name, as somebody says it who decides who may do it. The names are those of operations, and of kinds with something that is everybody's. */
export const WORKS: Record<string, string[]> = {
  'Connect their own Gmail': ['gmail.connect', 'gmail.check', 'gmail.disconnect'],
  'Have the mail in their own inbox sorted': ['sort.list', 'sort.preview', 'sort.decide', 'sort.on', 'sort.off', 'sort.now', 'sort.mail', 'sort.undo', 'sort.settle'],
  'Write mail, and keep mail on a customer': ['mail.write', 'mail.settle', 'mail.log', 'mail.search', 'mail.open'],
  'Answer from the shared addresses': ['reply.write', 'reply.settle'],
  'Take care of what comes in through the forms': ['form.assign', 'form.deal'],
  'Write mailings': ['mailing.write', 'mailing.move'],
  'Test and stop mailings': ['mailing.test', 'mailing.stop', 'mailings.turn'],
  'Send mail to many customers': [TO_CUSTOMERS],
  'Write down a yes or a no to mailings': ['consent.record'],
  'Save mail designs and their pictures': ['draft.save', 'picture.add'],
  'Upload files and pictures': ['file.done', 'picture.drop'],
  'Change the views that everybody sees': ['view'],
  'Merge records that are the same': ['merge'],
  'See everything that is kept about a person': ['person.all'],
  'Erase a person for good': ['person.erase'],
  'Read and erase what is confidential about candidates': ['sealed.read', 'sealed.erase', 'case.confirm', 'application.answers'],
};

const may = (role: ColleaguesRoleSums, kind: string, what: string) =>
  role.kinds.some((one) => one.kind === kind && one.may.includes(what));

/** What a role comes to, in the few lines that somebody goes by who gives one. It is read from what the server itself goes by. */
export const comesTo = (role: ColleaguesRoleSums) => ({
  'See customers and contacts': ['company', 'person'].every((kind) =>
    may(role, kind, 'see'),
  ),
  'See deals': may(role, 'deal', 'see'),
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

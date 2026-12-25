import {
  type Id,
  type Row,
  scope,
  useAnswer,
  useFind,
  useTotal,
  type Where,
} from 'scope';

export const SHOWN = [
  'state',
  'sender',
  'email',
  'company',
  'phone',
  'message',
  'event',
  'page',
  'said',
  'agreed',
  'caught',
  'why',
  'received',
  'form',
  'person',
  'task',
  'deal',
] as const;

export type Submission = Row<'submission', (typeof SHOWN)[number]>;

export type Filters = {
  view: 'open' | 'all' | 'held' | 'done' | 'spam';
  form: Id;
  event: string;
  q: string;
};

/** Job applications are not here. Where a form is not known yet nothing of what was written is shown. */
const NO_APPLICATIONS: Where = {
  any: [
    { field: 'form', empty: true },
    { field: 'form.sort', not: 'application' },
  ],
};

const VIEWS: Record<Filters['view'], Where> = {
  open: { field: 'state', is: ['new', 'open', 'held'] },
  all: { field: 'state', not: 'spam' },
  held: { field: 'state', is: 'held' },
  done: { field: 'state', is: 'done' },
  spam: { field: 'state', is: 'spam' },
};

const LOOKED_IN = [
  'sender',
  'email',
  'company',
  'phone',
  'message',
  'event',
  'page',
  'form.name',
];

const fitting = ({ form, event, q }: Filters): Where[] => [
  NO_APPLICATIONS,
  ...(form ? [{ field: 'form', is: form }] : []),
  ...(event ? [{ field: 'event', is: event }] : []),
  ...(q.trim()
    ? [{ any: LOOKED_IN.map((field) => ({ field, has: q.trim() })) }]
    : []),
];

/** The newest that fit, one more than asked for when there are more. They are old while they answer what was looked for before. */
export const useSubmissions = (filters: Filters, limit: number) => {
  const where = { all: [...fitting(filters), VIEWS[filters.view]] };
  const asked = JSON.stringify(where);
  const { answer, sorry } = useAnswer(
    async () => ({
      ...(await scope.find('submission', {
        fields: [...SHOWN],
        where,
        order: ['-received'],
        limit: limit + 1,
      })),
      asked,
    }),
    JSON.stringify([where, limit]),
  );

  return { answer, sorry, isOld: answer?.asked !== asked };
};

export const useSubmission = (id: Id | undefined) =>
  useFind('submission', {
    fields: [...SHOWN],
    where: { field: 'id', is: id ?? [] },
  })?.[0];

type Counted = { key: unknown; count: number };

/** How many there are in each state, by form and by event. */
export const useCounts = (filters: Filters) => {
  const all = fitting(filters);
  const side = VIEWS[filters.view === 'spam' ? 'spam' : 'all'];
  const states = useTotal({
    kind: 'submission',
    where: { all },
    by: 'state',
  }) as Counted[] | undefined;
  const forms = useTotal({
    kind: 'submission',
    where: { all: [...fitting({ ...filters, form: '', event: '' }), side] },
    by: 'form',
  }) as Counted[] | undefined;
  const events = useTotal({
    kind: 'submission',
    where: { all: [...fitting({ ...filters, event: '' }), side] },
    by: 'event',
  }) as Counted[] | undefined;
  const of = (...some: string[]) =>
    states
      ?.filter(({ key }) => some.includes(String(key)))
      .reduce((sum, { count }) => sum + count, 0);

  return {
    open: of('new', 'open', 'held'),
    held: of('held'),
    forms: (forms ?? []).flatMap(({ key, count }) =>
      key === null ? [] : [{ ...(key as { id: Id; name: string }), count }],
    ),
    events: (events ?? []).flatMap(({ key, count }) =>
      typeof key === 'string' && key !== '' ? [{ name: key, count }] : [],
    ),
  };
};

/** Everybody who can be asked to answer. */
export const useColleagues = () =>
  useFind('member', {
    fields: ['name', 'email'],
    where: { field: 'left_at', empty: true },
    order: ['name'],
    limit: 500,
  }) ?? [];

/** The forms that are on the website now. */
export const useActiveForms = () =>
  useFind('form', {
    fields: ['name', 'sort', 'owner'],
    where: {
      all: [
        { field: 'state', is: 'active' },
        { field: 'sort', not: 'application', empty: false },
      ],
    },
    order: ['name'],
    limit: 200,
  });

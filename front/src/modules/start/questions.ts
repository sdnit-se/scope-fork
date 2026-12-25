import { scope } from 'scope';

export const MEMBER = [
  'given',
  'family',
  'email',
  'zone',
  'left_at',
  'title',
  'language',
  'look',
  'size',
  'opens',
  'week',
  'dates',
  'times',
  'numbers',
] as const;

export const VIEW = [
  'name',
  'icon',
  'looks',
  'ask',
  'columns',
  'groups',
  'place',
  'owner',
] as const;
/** The question for all views that somebody may see. */
export const VIEWS = {
  fields: [...VIEW],
  order: ['place', 'name'],
  limit: 2000,
};
export const PAGE = ['name', 'sort', 'kind', 'layout'] as const;
export const ENTRY = [
  'name',
  'icon',
  'color',
  'kind',
  'target',
  'address',
  'folder',
  'place',
  'member',
  'takes_away',
  'sort',
] as const;

/** What every page begins with. */
export const QUESTIONS = {
  me: () => scope.act('profile', {}).then(({ answer }) => answer),
  kinds: () => scope.act('kinds', {}).then(({ answer }) => answer),
  members: () => scope.find('member', { fields: [...MEMBER], limit: 2000 }),
  views: () => scope.find('view', VIEWS),
  pages: () =>
    scope.find('page', { fields: [...PAGE], order: ['made_at'], limit: 2000 }),
  entries: () =>
    scope.find('entry', { fields: [...ENTRY], order: ['place'], limit: 2000 }),
};

const FIRST = 'scope-first';
const here = window.location.pathname + window.location.search;
type Asked = Parameters<typeof scope.act>;

/** What the page at each of the last few addresses asked when it opened. */
const remembered = (): Record<string, Asked[]> => {
  try {
    return JSON.parse(window.localStorage.getItem(FIRST) ?? '{}');
  } catch {
    return {};
  }
};

/** What was asked ahead at this start. */
let ahead: Asked[] = [];

/** Keeps what this page has asked by itself, for the next time that somebody begins at its address. */
export const rememberFirst = () => {
  const { [here]: _, ...others } = remembered();
  const asked = scope
    .asked(ahead)
    .filter(([name]) => name === 'find' || name === 'total');
  try {
    window.localStorage.setItem(
      FIRST,
      JSON.stringify({
        ...Object.fromEntries(Object.entries(others).slice(-4)),
        [here]: asked,
      }),
    );
  } catch {
    // A browser that lets nobody keep anything asks when the page has come.
  }
};

let stops: (() => void)[] = [];

/**
 * Asks it before the program that is going to show it has come, and with it what the same page asked the last time, which is nearly always what it
 * is going to ask now.
 */
export const askFirst = () => {
  ahead = remembered()[here] ?? [];
  const before = ahead.map(
    (asked) => () =>
      scope.act(...asked).then(({ answer }) => answer as { rests: string[] }),
  );
  stops = [...Object.values(QUESTIONS), ...before].map((ask) =>
    scope.watch<{ rests: string[] }>(ask, () => undefined),
  );
};

/** The program is there, and has asked for itself. */
export const haveAsked = () => stops.splice(0).forEach((stop) => stop());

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

let stops: (() => void)[] = [];

/** Asks it before the program that is going to show it has come. */
export const askFirst = () => {
  stops = Object.values(QUESTIONS).map((ask) =>
    scope.watch<{ rests: string[] }>(ask, () => undefined),
  );
};

/** The program is there, and has asked for itself. */
export const haveAsked = () => stops.splice(0).forEach((stop) => stop());

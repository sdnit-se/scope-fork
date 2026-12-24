export type Route =
  | { screen: 'mail'; tab: 'emails' | 'designs' | 'brand' | 'archive' }
  | { screen: 'newMail' }
  | { screen: 'designer' | 'mailPreview'; kind: 'email' | 'design'; id: string; step?: 'recipients' | 'review' }
  | { screen: 'unknown' };

const HOME = '/shebang/mail';

export const MAIL = {
  home: HOME,
  designs: `${HOME}/designs`,
  brand: `${HOME}/brand`,
  archive: `${HOME}/archive`,
  new: `${HOME}/new`,
  designer: (kind: 'email' | 'design', id: string) => `${HOME}/${kind}/${id}`,
  preview: (kind: 'email' | 'design', id: string) => `${HOME}/${kind}/${id}/preview`,
  recipients: (id: string) => `${HOME}/email/${id}/recipients`,
  review: (id: string) => `${HOME}/email/${id}/review`,
} as const;

/** Where a list is, outside these screens. */
export const LISTS = { all: '/objects/lists', one: (id: string) => `/object/list/${id}` } as const;

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseRoute(pathname: string): Route {
  const [first, id, third, ...more] = pathname.slice(HOME.length).split('/').filter((part) => part !== '');

  if (first === undefined) return { screen: 'mail', tab: 'emails' };

  if (id === undefined) {
    const tab = ({ designs: 'designs', brand: 'brand', archive: 'archive' } as const)[first];

    return tab ? { screen: 'mail', tab } : { screen: first === 'new' ? 'newMail' : 'unknown' };
  }

  const kind = ({ email: 'email', design: 'design' } as const)[first];

  if (!kind || !ID.test(id) || more.length > 0) return { screen: 'unknown' };

  if (third === undefined) return { screen: 'designer', kind, id: id.toLowerCase() };

  if ((third === 'recipients' || third === 'review') && kind === 'email') return { screen: 'designer', kind, id: id.toLowerCase(), step: third };

  return third === 'preview' ? { screen: 'mailPreview', kind, id: id.toLowerCase() } : { screen: 'unknown' };
}

const SWEDISH: Partial<Record<string, string>> = { epost: 'mail', designer: 'designs', varumarke: 'brand', arkiv: 'archive', nytt: 'new', mejl: 'email', forhandsgranska: 'preview' };

/** The address of today for one from when they were in Swedish. */
export const renamed = (pathname: string): string => pathname.split('/').map((part) => SWEDISH[part] ?? part).join('/');

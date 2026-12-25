import { useAtomValue } from 'jotai';
import { matchPath, useLocation } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';

import { useDefaultHomePagePath } from '@/navigation/hooks/useDefaultHomePagePath';
import { kindsState, many as manyOf } from '@/records/kinds';
import { listNow, nameNow } from '@/records/oldNames';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { isAreaPage } from '~/areas/routes';
import { standingState } from '~/areas/signin/standing';

/** Pages of the old program that are a part of another one, or have another address. The first that fits counts. */
const BEFORE: [address: string, now: string][] = [
  ['/settings/security', '/settings/general'],
  ['/settings/general/*', '/settings/general'],
  ['/settings/members/roles', '/settings/members#roles'],
  ['/settings/profile/*', '/settings/profile'],
  ['/settings/accounts/*', '/settings/app-preferences'],
  ['/settings/app-preferences/accounts/*', '/settings/app-preferences'],
  ['/settings/communications/*', '/settings/communications'],
  ['/settings/email/*', '/settings/communications'],
  ['/settings/developers/apis/*', '/settings/developers#keys'],
  ['/settings/developers/*', '/settings/developers'],
  ['/settings/playground/*', '/settings/developers#api'],
  ['/settings/admin-panel/*', '/settings/operations'],
  // Two pages that somebody had laid out: the shared inbox, and the switch for mail to many.
  ['/page/965d231c-07b0-47c2-9602-5fd2df47104f', '/mailbox'],
  ['/page/36e0b76f-c4a8-4044-adb2-747c7cf61427', '/settings/mailings'],
];

/** Where somebody who opens this address is sent instead, if anywhere. */
export const usePageChangeEffectNavigateLocation = (): string | undefined => {
  const { defaultHomePagePath } = useDefaultHomePagePath();
  const { pathname, search, hash } = useLocation();
  const kinds = useAtomValue(kindsState);
  const isAsking = useAtomStateValue(standingState) === 'asking';

  // Nobody is sent anywhere before it is known who they are and what there is.
  if (isAsking) return;
  if (pathname === AppPath.Index) return defaultHomePagePath;

  const kindSet = matchPath('/settings/objects/:kinds/*', pathname)?.params
    .kinds;
  if (kindSet !== undefined && listNow(kindSet) !== kindSet)
    return pathname.replace(kindSet, listNow(kindSet)) + search + hash;

  const now = BEFORE.find(([address]) => matchPath(address, pathname))?.[1];
  if (now !== undefined && now !== pathname) return now;

  // An area answers for its own pages, also where a list or a page would be.
  if (isAreaPage(pathname)) return;

  const many = matchPath(AppPath.RecordIndexPage, pathname)?.params
    .objectNamePlural;
  const one = matchPath(AppPath.RecordShowPage, pathname)?.params
    .objectNameSingular;
  const name = many ?? one;
  if (
    name !== undefined &&
    !kinds.some((kind) => name === (many ? manyOf(kind.name) : kind.name))
  ) {
    const called = many ? listNow(name) : nameNow(name);
    return called === name
      ? AppPath.NotFound
      : pathname.replace(name, called) + search + hash;
  }

  // Nothing is a page of its own any more that somebody laid out: such pages are areas.
  if (matchPath(AppPath.PageLayoutPage, pathname)) return AppPath.NotFound;
};

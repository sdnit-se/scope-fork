import { useAtomValue } from 'jotai';
import { matchPath, useLocation } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';

import { useDefaultHomePagePath } from '@/navigation/hooks/useDefaultHomePagePath';
import { kindsState, many as manyOf } from '@/records/kinds';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { isAreaPage } from '~/areas/routes';
import { standingState } from '~/areas/signin/standing';

/** What a kind is called in addresses that people saved before the names changed. */
const BEFORE: Record<string, string> = {
  opportunities: 'deals',
  opportunity: 'deal',
  messageLists: 'lists',
  messageList: 'list',
  jobApplications: 'applications',
  jobApplication: 'application',
  recruitingJobs: 'openings',
  recruitingJob: 'opening',
  websiteForms: 'forms',
  websiteForm: 'form',
};

/** Pages of Settings that have become a part of another one. */
const WITHIN: Record<string, string> = {
  '/settings/security': '/settings/general',
  '/settings/members/roles': '/settings/members#roles',
};

/** Where somebody who opens this address is sent instead, if anywhere. */
export const usePageChangeEffectNavigateLocation = (): string | undefined => {
  const { defaultHomePagePath } = useDefaultHomePagePath();
  const { pathname, search, hash } = useLocation();
  const kinds = useAtomValue(kindsState);
  const isAsking = useAtomStateValue(standingState) === 'asking';

  // Nobody is sent anywhere before it is known who they are and what there is.
  if (isAsking) return;
  if (pathname === AppPath.Index) return defaultHomePagePath;

  if (WITHIN[pathname]) return WITHIN[pathname];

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
    return BEFORE[name] === undefined
      ? AppPath.NotFound
      : pathname.replace(name, BEFORE[name]) + search + hash;
  }

  // Nothing is a page of its own any more that somebody laid out: such pages are areas.
  if (matchPath(AppPath.PageLayoutPage, pathname)) return AppPath.NotFound;
};

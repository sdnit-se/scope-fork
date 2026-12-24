import { matchPath, useLocation } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';

import { useDefaultHomePagePath } from '@/navigation/hooks/useDefaultHomePagePath';
import { metadataStoreState } from '@/metadata-store/states/metadataStoreState';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { isAreaPage } from '~/areas/routes';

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
  const kinds = useAtomFamilyStateValue(
    metadataStoreState,
    'objectMetadataItems',
  );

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
    kinds.status === 'up-to-date' &&
    !kinds.current.some((kind) =>
      Object.entries(kind).some(
        ([field, value]) =>
          field === (many ? 'namePlural' : 'nameSingular') && value === name,
      ),
    )
  ) {
    return BEFORE[name] === undefined
      ? AppPath.NotFound
      : pathname.replace(name, BEFORE[name]) + search + hash;
  }

  // Nothing is a page of its own any more that somebody laid out: such pages are areas.
  if (matchPath(AppPath.PageLayoutPage, pathname)) return AppPath.NotFound;
};

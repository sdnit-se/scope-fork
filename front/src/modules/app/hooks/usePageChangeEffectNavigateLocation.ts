import { matchPath, useLocation } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';

import { useIsLogged } from '@/auth/hooks/useIsLogged';
import { returnToPathState } from '@/auth/states/returnToPathState';
import { isValidReturnToPath } from '@/auth/utils/isValidReturnToPath';
import { useDefaultHomePagePath } from '@/navigation/hooks/useDefaultHomePagePath';
import { metadataStoreState } from '@/metadata-store/states/metadataStoreState';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { isAreaPage } from '~/areas/routes';
import { isMatchingLocation } from '~/utils/isMatchingLocation';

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

/** Where somebody who opens this address is sent instead, if anywhere. */
export const usePageChangeEffectNavigateLocation = (): string | undefined => {
  const isLogged = useIsLogged();
  const { defaultHomePagePath } = useDefaultHomePagePath();
  const location = useLocation();
  const { pathname, search, hash } = location;
  const kinds = useAtomFamilyStateValue(
    metadataStoreState,
    'objectMetadataItems',
  );
  const pages = useAtomFamilyStateValue(metadataStoreState, 'pageLayouts');
  const asked = new URLSearchParams(search).get('returnToPath') ?? '';
  const remembered = useAtomStateValue(returnToPathState);

  const isSigningIn = [AppPath.SignInUp, AppPath.Invite].some((path) =>
    isMatchingLocation(location, path),
  );
  if (!isLogged) return isSigningIn ? undefined : AppPath.SignInUp;
  if (isSigningIn || pathname === AppPath.Index) {
    return (
      [remembered, asked].find((path) => path && isValidReturnToPath(path)) ??
      defaultHomePagePath
    );
  }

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

  const page = matchPath(AppPath.PageLayoutPage, pathname)?.params.pageLayoutId;
  if (
    page !== undefined &&
    pages.status === 'up-to-date' &&
    !pages.current.some((it) => 'id' in it && it.id === page)
  ) {
    return AppPath.NotFound;
  }
};

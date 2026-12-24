import { t } from '@lingui/core/macro';
import { AppPath } from 'twenty-shared/types';
import { MainButton } from 'twenty-ui/components/input';

import { AnimatedPlaceholder } from '@/ui/feedback/empty-state/components/AnimatedPlaceholder/AnimatedPlaceholder';
import { EmptyState } from '@/ui/feedback/empty-state/components/EmptyState';
import { ErrorState } from '@/ui/feedback/empty-state/components/ErrorState';
import { NavigationButton } from '@/ui/input/components/NavigationButton';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';

/** An address that leads nowhere, or to something that whoever is signed in may not see. The menu stays where it is. */
export const NotFound = () => (
  <>
    <PageTitle title={t`Page Not Found | Scope`} />
    <ErrorState.Root>
      <AnimatedPlaceholder type="error404" />
      <EmptyState.Content>
        <ErrorState.Title>{t`There is no page here`}</ErrorState.Title>
        <ErrorState.Description>
          {t`It may have been deleted, or your role does not let you see it.`}
        </ErrorState.Description>
      </EmptyState.Content>
      <NavigationButton
        buttonComponent={MainButton}
        to={AppPath.Index}
      >{t`Go to the start page`}</NavigationButton>
    </ErrorState.Root>
  </>
);

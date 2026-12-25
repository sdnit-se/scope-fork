import { type PropsWithChildren, useEffect, useState } from 'react';
import { useToast } from 'twenty-ui/components/feedback';

import { AppToaster } from '@/ui/feedback/toast/components/AppToaster';
import { BaseThemeProvider } from '@/ui/theme/components/BaseThemeProvider';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { LetIn } from '~/areas/agents/LetIn';
import { BEFORE, told } from '~/areas/signin/doors';
import { profileState, standingState } from '~/areas/signin/standing';
import { Waiting } from '~/areas/signin/Waiting';
import { word } from '~/areas/word';
import { soon } from '~/utils/soon';

const SignIn = soon(
  () => import('~/areas/signin/SignIn').then((it) => ({ default: it.SignIn })),
  null,
);

/** Whoever is in has nothing to do at the pages before that, and comes to the first one, with what those had to say. */
const Inside = ({ children }: PropsWithChildren) => {
  const { enqueueToast } = useToast();
  const [reason] = useState(() => {
    if (!BEFORE.test(window.location.pathname)) return null;
    const { sorry } = told();
    window.history.replaceState(null, '', '/');
    return sorry;
  });

  useEffect(() => {
    if (reason) enqueueToast({ status: 'error', children: word(reason) });
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [reason]);

  return children;
};

/** What stands before the program itself, at any address: signing in, waiting for a role, and letting an agent in. */
export const Entrance = ({ children }: PropsWithChildren) => {
  const standing = useAtomStateValue(standingState);
  const me = useAtomStateValue(profileState);
  const page =
    standing === 'out' ? (
      <SignIn />
    ) : standing === 'waits' && me ? (
      <Waiting me={me} />
    ) : standing === 'in' && window.location.pathname === '/authorize' ? (
      <LetIn />
    ) : undefined;

  if (page)
    return (
      <BaseThemeProvider>
        {page}
        <AppToaster />
      </BaseThemeProvider>
    );

  return standing === 'in' ? <Inside>{children}</Inside> : children;
};

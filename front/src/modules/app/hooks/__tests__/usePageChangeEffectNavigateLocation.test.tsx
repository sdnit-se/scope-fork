import { renderHook } from '@testing-library/react';
import { Provider } from 'jotai';
import { type PropsWithChildren } from 'react';
import { MemoryRouter } from 'react-router-dom';

import { usePageChangeEffectNavigateLocation } from '@/app/hooks/usePageChangeEffectNavigateLocation';
import { fill } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { KNOWN, mayChange } from '~/testing/known';

const from = (address: string) =>
  renderHook(usePageChangeEffectNavigateLocation, {
    wrapper: ({ children }: PropsWithChildren) => (
      <Provider store={jotaiStore}>
        <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>
      </Provider>
    ),
  }).result.current;

beforeEach(() => void resetJotaiStore());

it.each([
  ['/objects/companies', undefined],
  ['/object/person/7', undefined],
  ['/inbox', undefined],
  // Bookmarks from before the names changed, with all that stands after them.
  ['/objects/opportunities?viewId=7#top', '/objects/deals?viewId=7#top'],
  ['/object/jobApplication/7', '/object/application/7'],
  ['/objects/messageCampaigns?viewId=7', '/objects/mailings?viewId=7'],
  ['/settings/objects/opportunities/stage', '/settings/objects/deals/stage'],
  ['/settings/objects/people', undefined],
  ['/settings/security', '/settings/general'],
  ['/settings/profile', undefined],
  ['/settings/profile/two-factor-authentication/TOTP', '/settings/profile'],
  ['/settings/accounts/emails', '/settings/app-preferences'],
  ['/settings/app-preferences', undefined],
  ['/settings/developers', undefined],
  ['/settings/developers/apis/7', '/settings/developers#keys'],
  ['/page/965d231c-07b0-47c2-9602-5fd2df47104f', '/mailbox'],
  ['/settings/members/roles', '/settings/members#roles'],
  // What nobody has, and the pages that somebody laid out by themselves.
  ['/objects/dragons', '/not-found'],
  ['/page/7', '/not-found'],
])('sends whoever opens %s to %s', async (address, to) => {
  await fill(mayChange('deal', 'application'));
  expect(from(address)).toBe(to);
});

it('sends nobody anywhere before it is known what there is', async () => {
  expect(from('/')).toBeUndefined();
  expect(from('/objects/companies')).toBeUndefined();
  await fill(KNOWN);
  expect(from('/objects/deals')).toBe('/not-found');
});

it('begins at the first thing in the menu', async () => {
  await fill(KNOWN);
  expect(from('/')).toMatch(/^\/objects\/companies/);
});

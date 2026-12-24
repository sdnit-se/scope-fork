import { enUS } from 'date-fns/locale';
import { type Kind, Refused, scope, sentence } from 'scope';
import { SOURCE_LOCALE } from 'twenty-shared/translations';
import { isValidLocale, normalizeLocale } from 'twenty-shared/utils';

import { currentUserState } from '@/auth/states/currentUserState';
import { currentUserWorkspaceState } from '@/auth/states/currentUserWorkspaceState';
import { currentWorkspaceDeletedMembersState } from '@/auth/states/currentWorkspaceDeletedMembersState';
import { currentWorkspaceMembersState } from '@/auth/states/currentWorkspaceMembersState';
import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { isCookieAuthActiveState } from '@/auth/states/isCookieAuthActiveState';
import { isCurrentUserLoadedState } from '@/auth/states/isCurrentUserLoadedState';
import { clearAllSessionLocalStorageKeys } from '@/auth/utils/clearAllSessionLocalStorageKeys';
import { dateLocaleState } from '@/localization/states/dateLocaleState';
import { workspaceMemberFormatPreferencesState } from '@/localization/states/workspaceMemberFormatPreferencesState';
import { getFormatPreferencesFromWorkspaceMember } from '@/localization/utils/format-preferences/getFormatPreferencesFromWorkspaceMember';
import { isMinimalMetadataReadyState } from '@/metadata-store/states/isMinimalMetadataReadyState';
import {
  type MetadataEntityKey,
  metadataStoreState,
} from '@/metadata-store/states/metadataStoreState';
import {
  entries,
  ENTRY,
  type Entry,
  PAGE,
  type Page,
  takenAway,
  VIEW,
  type View,
  views,
} from '@/start/arrangement';
import { takenAwayState } from '@/navigation-menu-item/menu-choice/states/takenAwayState';
import { kindsState } from '@/records/kinds';
import { pagesState } from '@/records/page/pages';
import { fields, objects } from '@/start/kinds';
import {
  colleague,
  company,
  MEMBER,
  type Member,
  member,
  rights,
  user,
} from '@/start/people';
import {
  type Myself,
  profileState,
  standingState,
} from '~/areas/signin/standing';
import { getDateFnsLocale } from '@/ui/field/display/utils/getDateFnsLocale';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { type State } from '@/ui/utilities/state/jotai/types/State';
import { dynamicActivate } from '~/utils/i18n/dynamicActivate';
import { isDeeplyEqual } from '~/utils/isDeeplyEqual';

/** Everything that a page needs to know before it can show anything. */
export type Known = {
  me: Myself;
  kinds: Kind[];
  members: Member[];
  views: View[];
  pages: Page[];
  entries: Entry[];
};

/** What is as it was stays the very same, so that nothing is drawn again for it. */
const show = <T>(state: State<T>, value: T) => {
  const was = jotaiStore.get(state.atom);
  jotaiStore.set(state.atom, isDeeplyEqual(was, value) ? was : value);
};

const keep = (key: MetadataEntityKey, current: object[]) => {
  const atom = metadataStoreState.atomFamily(key);
  const was = jotaiStore.get(atom);
  if (was.status !== 'up-to-date' || !isDeeplyEqual(was.current, current))
    jotaiStore.set(atom, { current, draft: [], status: 'up-to-date' });
};

const speak = async (language: string) => {
  const locale = normalizeLocale(language);
  const known = isValidLocale(locale) ? locale : SOURCE_LOCALE;
  if (jotaiStore.get(dateLocaleState.atom).locale === known) return;
  await dynamicActivate(known);
  jotaiStore.set(dateLocaleState.atom, {
    locale: known,
    localeCatalog: (await getDateFnsLocale(known)) ?? enUS,
  });
};

/** Lays what the server said in the stores that the screens read. */
export const fill = async (known: Known) => {
  const { me } = known;
  const mine = member(me);
  await speak(mine.locale ?? SOURCE_LOCALE);

  show(currentUserState, user(me));
  show(currentWorkspaceMemberState, mine);
  show(
    workspaceMemberFormatPreferencesState,
    getFormatPreferencesFromWorkspaceMember(mine),
  );
  show(
    currentWorkspaceMembersState,
    known.members.filter(({ left_at }) => !left_at).map(colleague),
  );
  show(
    currentWorkspaceDeletedMembersState,
    known.members
      .filter(({ left_at }) => left_at)
      .map((one) => ({
        ...colleague(one),
        __typename: 'DeletedWorkspaceMember',
      })),
  );
  show(currentWorkspaceState, company(me, known.members));
  show(currentUserWorkspaceState, rights(known.kinds));

  if (!isDeeplyEqual(jotaiStore.get(kindsState), known.kinds))
    jotaiStore.set(kindsState, known.kinds);
  if (!isDeeplyEqual(jotaiStore.get(pagesState), known.pages))
    jotaiStore.set(pagesState, known.pages);
  keep('objectMetadataItems', objects(known.kinds));
  keep('fieldMetadataItems', fields(known.kinds));
  for (const [key, rows] of Object.entries({
    ...views(known.kinds, known.views),
  }))
    keep(key as MetadataEntityKey, rows);
  keep('navigationMenuItems', entries(known.kinds, known.entries));
  show(takenAwayState, takenAway(known.entries));

  jotaiStore.set(isCookieAuthActiveState.atom, true);
  jotaiStore.set(isCurrentUserLoadedState.atom, true);
  jotaiStore.set(isMinimalMetadataReadyState.atom, true);
  show(profileState, me);
  show(standingState, me.waits ? 'waits' : 'in');
};

/** Nobody is signed in. What the page remembers of whoever was is forgotten, and the page where one signs in shows itself. */
const forget = () => {
  clearAllSessionLocalStorageKeys();
  for (const state of [
    currentUserState,
    currentUserWorkspaceState,
    currentWorkspaceMemberState,
    currentWorkspaceState,
  ])
    jotaiStore.set((state as State<null>).atom, null);
  jotaiStore.set(isCookieAuthActiveState.atom, false);
  jotaiStore.set(isCurrentUserLoadedState.atom, true);
  jotaiStore.set(isMinimalMetadataReadyState.atom, true);
  show(profileState, null);
  show(standingState, 'out');
};

/** Asks who we are and what there is, and keeps the stores true for as long as the page is open. */
export const start = () => {
  const known: Partial<Known> = {};
  const stops: (() => void)[] = [];
  let asking: Promise<{ answer: { id: string } } | undefined> | undefined;
  const learn = (news: Partial<Known>) => {
    // Another person has signed in, in another tab. What stands on the page is not theirs.
    if (news.me && known.me && news.me.id !== known.me.id)
      return window.location.reload();
    Object.assign(known, news);
    if (Object.keys(known).length === 6) void fill(known as Known);
  };
  const watch = <T extends { rests: string[] }>(
    ask: () => Promise<T>,
    heard: (answer: T) => Partial<Known>,
  ) =>
    stops.push(
      scope.watch(
        ask,
        (answer) => learn(heard(answer)),
        async (error) => {
          const code = error instanceof Refused ? error.refusal.code : 'busy';
          if (code === 'signed-out') {
            // Somebody may have signed in anew in this browser while this was on its way.
            const now = await (asking ??= scope
              .act('profile', {})
              .catch(() => undefined)
              .finally(() => (asking = undefined)));
            if (now && known.me && now.answer.id !== known.me.id)
              return window.location.reload();
            if (now) return;
            stops.forEach((stop) => stop());
            forget();
          } else if (code === 'forbidden' || code === 'unknown')
            // Closed to this role, as nearly all is to somebody who has none yet.
            learn(heard({ rows: [], rests: [] } as unknown as T));
          else console.error(sentence(error), error);
        },
      ),
    );

  watch(
    async () => {
      const { answers } = await scope.call([
        { do: 'profile' },
        { do: 'kinds' },
      ]);
      return {
        answers,
        // `pass` is a way in. When this one has ended, that is found out here and at once.
        rests: [
          'kind',
          'field',
          'role',
          'rights',
          'holds',
          'pass',
          ...answers[0].rests,
        ],
      };
    },
    ({ answers: [me, { kinds }] }) => ({
      me: me as Myself,
      kinds,
    }),
  );
  watch(
    () => scope.find('member', { fields: [...MEMBER], limit: 2000 }),
    ({ rows }) => ({ members: rows }),
  );
  watch(
    () =>
      scope.find('view', {
        fields: [...VIEW],
        order: ['place', 'name'],
        limit: 2000,
      }),
    ({ rows }) => ({ views: rows }),
  );
  watch(
    () =>
      scope.find('page', {
        fields: [...PAGE],
        order: ['made_at'],
        limit: 2000,
      }),
    ({ rows }) => ({ pages: rows }),
  );
  watch(
    () =>
      scope.find('entry', {
        fields: [...ENTRY],
        order: ['place'],
        limit: 2000,
      }),
    ({ rows }) => ({ entries: rows }),
  );
};

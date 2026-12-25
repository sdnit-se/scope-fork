import { type Kind, Refused, scope, sentence } from 'scope';

import { begin } from '@/activities/words';
import { currentUserWorkspaceState } from '@/auth/states/currentUserWorkspaceState';
import { currentWorkspaceDeletedMembersState } from '@/auth/states/currentWorkspaceDeletedMembersState';
import { currentWorkspaceMembersState } from '@/auth/states/currentWorkspaceMembersState';
import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { languageOf, speak } from '@/localization/language';
import { workspaceMemberFormatPreferencesState } from '@/localization/states/workspaceMemberFormatPreferencesState';
import { getFormatPreferencesFromWorkspaceMember } from '@/localization/utils/format-preferences/getFormatPreferencesFromWorkspaceMember';
import { navigationMenuItemsState } from '@/navigation-menu-item/common/states/navigationMenuItemsState';
import { takenAwayState } from '@/navigation-menu-item/menu-choice/states/takenAwayState';
import { kindsState } from '@/records/kinds';
import { pagesState } from '@/records/page/pages';
import {
  entries,
  type Entry,
  type Page,
  takenAway,
  type View,
  views,
} from '@/start/arrangement';
import { forgetBefore, takeTab } from '@/start/before';
import { rememberLanguage } from '@/start/begin';
import {
  colleague,
  company,
  type Member,
  member,
  rights,
} from '@/start/people';
import { haveAsked, QUESTIONS } from '@/start/questions';
import { leaveInputs } from '@/ui/input/hooks/useLeaveInput';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { type State } from '@/ui/utilities/state/jotai/types/State';
import { viewsState } from '@/views/states/viewsState';
import {
  lookWith,
  type Myself,
  profileState,
  standingState,
} from '~/areas/signin/standing';
import { keepUnsent, sealedIn } from '~/areas/unsent';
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

/** Lays what the server said in the stores that the screens read. */
export const fill = async (known: Known) => {
  const { me } = known;
  const mine = member(me);
  const language = languageOf(mine.locale ?? '');
  rememberLanguage(language);
  await speak(language);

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
    known.members.filter(({ left_at }) => left_at).map(colleague),
  );
  show(currentWorkspaceState, company(me));
  show(currentUserWorkspaceState, rights(known.kinds));

  if (!isDeeplyEqual(jotaiStore.get(kindsState), known.kinds))
    jotaiStore.set(kindsState, known.kinds);
  if (!isDeeplyEqual(jotaiStore.get(pagesState), known.pages))
    jotaiStore.set(pagesState, known.pages);
  show(viewsState, views(known.kinds, known.views));
  show(navigationMenuItemsState, entries(known.kinds, known.entries));
  show(takenAwayState, takenAway(known.entries));

  show(profileState, me);
  show(standingState, me.waits ? 'waits' : 'in');
  if (me.waits) return;
  begin(me.id);
  void keepUnsent(jotaiStore, me.id);
};

/** Nobody is signed in. What the page knows of whoever was is forgotten, and the page where one signs in shows itself. */
const forget = () => {
  for (const state of [
    currentUserWorkspaceState,
    currentWorkspaceMemberState,
    currentWorkspaceState,
  ])
    jotaiStore.set((state as State<null>).atom, null);
  sealedIn(jotaiStore).forget();
  show(profileState, null);
  show(standingState, 'out');
};

/** Another person has signed in, in another tab or in this one. What stands on the page is not theirs, so they are not asked whether it may go. */
const giveWay = () => {
  sealedIn(jotaiStore).forget();
  window.location.reload();
};

/** Asks who we are and what there is, and keeps the stores true for as long as the page is open. */
export const start = () => {
  forgetBefore();
  const known: Partial<Known> = {};
  const stops: (() => void)[] = [];
  const learn = (news: Partial<Known>) => {
    if (
      news.me &&
      news.me.id !== known.me?.id &&
      (takeTab(news.me.id) || known.me)
    )
      return giveWay();
    // Somebody who waited has been given a role. All else that is known is from when it was closed to them, and so has no menu to begin at.
    if (known.me?.waits && news.me && !news.me.waits)
      return window.location.reload();
    Object.assign(known, news);
    if (Object.keys(known).length === 6) void fill(known as Known);
  };
  let leaving: Promise<boolean> | undefined;
  const leave = async (): Promise<boolean> => {
    // Somebody may have signed in anew in this browser while this was on its way.
    const now = await scope.act('profile', {}).catch(() => undefined);
    if (now && now.answer.id === known.me?.id) {
      leaving = undefined;
      return true;
    }
    if (now) giveWay();
    else {
      stops.forEach((stop) => stop());
      // What is typed in an open field is saved when they are in again.
      leaveInputs();
      forget();
    }
    return false;
  };
  // All that hears of it asks here, and it is looked into once.
  const look = () => (leaving ??= leave());
  lookWith(look);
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
          if (code === 'signed-out') void look();
          else if (code === 'forbidden' || code === 'unknown')
            // Closed to this role, as nearly all is to somebody who has none yet.
            learn(heard({ rows: [], rests: [] } as unknown as T));
          else console.error(sentence(error), error);
        },
      ),
    );

  watch(QUESTIONS.me, (me) => ({ me: me as Myself }));
  watch(QUESTIONS.kinds, ({ kinds }) => ({ kinds }));
  watch(QUESTIONS.members, ({ rows }) => ({ members: rows }));
  watch(QUESTIONS.views, ({ rows }) => ({ views: rows }));
  watch(QUESTIONS.pages, ({ rows }) => ({ pages: rows }));
  watch(QUESTIONS.entries, ({ rows }) => ({ entries: rows }));
  haveAsked();
};

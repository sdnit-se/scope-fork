import { useReducer } from 'react';
import {
  type InboxItem as Item,
  type InboxMark,
  scope,
  sentence,
  useAnswer,
} from 'scope';

/** What waits for me, true for as long as it is on the screen. */
export const useInbox = () => {
  const [turn, refresh] = useReducer((turn: number) => turn + 1, 0);

  return {
    ...useAnswer(
      // Whoever presses to have it anew is not given what was kept.
      () =>
        scope
          .act('inbox', {}, turn > 0 ? {} : undefined)
          .then(({ answer }) => answer),
      `inbox ${turn}`,
    ),
    refresh,
  };
};

export const useInboxUnreadCount = () => useInbox().answer?.unread ?? 0;

export type Mark = Omit<InboxMark, 'what'> | 'done';

/** Does what was asked with one item, and gives a sentence when it was refused. */
export const mark = (item: Item, how: Mark): Promise<string | undefined> =>
  (how === 'done'
    ? scope.set('task', item.id, { state: 'done' })
    : scope.act('inbox.mark', { what: item.what, ...how })
  ).then(() => undefined, sentence);

export type View = 'active' | 'snoozed' | 'dismissed';

export const viewOf = ({ dismissed, until }: Item): View =>
  dismissed ? 'dismissed' : until ? 'snoozed' : 'active';

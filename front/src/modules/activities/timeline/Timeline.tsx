import { styled } from '@linaria/react';
import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
import { useState } from 'react';
import {
  type ActivityEntry as Happened,
  type ActivityHappenings as Happenings,
  type Id,
  scope,
  sentence,
  useAnswer,
} from 'scope';
import { themeCssVariables } from 'twenty-ui/theme';

import { CustomResolverFetchMoreLoader } from '@/activities/components/CustomResolverFetchMoreLoader';
import { SkeletonLoader } from '@/activities/components/SkeletonLoader';
import { Begin } from '@/activities/timeline/Begin';
import { Entry, SLOT } from '@/activities/timeline/Entry';
import { Narrow } from '@/activities/timeline/Narrow';
import { type Group, usePicked } from '@/activities/timeline/shown';
import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { nameOf } from '@/records/values';
import { AnimatedPlaceholder } from '@/ui/feedback/empty-state/components/AnimatedPlaceholder/AnimatedPlaceholder';
import { EmptyState } from '@/ui/feedback/empty-state/components/EmptyState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { type BlockProps } from '~/areas/area';

const StyledTimeline = styled.div`
  position: relative;
`;

const StyledActions = styled.div`
  background: ${themeCssVariables.background.primary};
  display: flex;
  position: absolute;
  right: 0;
  top: -${themeCssVariables.spacing[1]};
  z-index: 3;
`;

const StyledMonth = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.light};
  display: flex;
  font-size: ${themeCssVariables.font.size.xs};
  font-weight: ${themeCssVariables.font.weight.semiBold};
  gap: ${themeCssVariables.spacing[4]};

  &::after {
    background: ${themeCssVariables.border.color.light};
    content: '';
    flex: 1;
    height: 1px;
  }
`;

const StyledEntries = styled.div`
  margin: ${themeCssVariables.spacing[7]} 0;
  position: relative;

  &::before {
    background: ${themeCssVariables.background.secondary};
    border: 1px solid ${themeCssVariables.border.color.light};
    border-radius: ${themeCssVariables.border.radius.md};
    content: '';
    height: 100%;
    inset-inline-start: 0;
    position: absolute;
    top: 0;
    width: ${SLOT}px;
  }
`;

const groupOf = ({ did, kind, id }: Happened, record: Id): Group =>
  did === 'clicked'
    ? 'message'
    : id === record ||
        (!(did === 'linked' || did === 'unlinked') &&
          !['note', 'task', 'file', 'sealed'].includes(kind))
      ? 'changes'
      : kind === 'reply'
        ? 'message'
        : kind === 'sealed'
          ? 'note'
          : (kind as Group);

/** The entries month by month, the latest first. */
const byMonth = (entries: Happened[]) => {
  const months = new Map<string, Happened[]>();
  for (const entry of entries.toSorted(
    (a, b) => Date.parse(b.at) - Date.parse(a.at),
  )) {
    const at = new Date(entry.at);
    const month = `${at.getFullYear()}-${at.getMonth()}`;
    months.set(month, [...(months.get(month) ?? []), entry]);
  }

  return [...months.values()];
};

/** Mail to and from the shared inbox, and what somebody has sent or kept from their own Gmail, which is a note. */
const isMail = ({ kind, sort }: Happened) =>
  kind === 'message' || kind === 'reply' || sort === 'email';

type HappeningProps = {
  id: Id;
  kind: string;
  name: string;
  /** Only the mail of all that has happened. */
  mail: boolean;
};

const Happening = ({ id, kind, name, mail }: HappeningProps) => {
  const me = useAtomStateValue(currentWorkspaceMemberState)?.name;
  const [picked] = usePicked(id);
  const [older, setOlder] = useState<Happenings[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const ask = (before?: number) =>
    scope.act('timeline', { record: id, before }).then(({ answer }) => answer);
  const { answer, sorry } = useAnswer(() => ask(), `timeline ${id}`);
  const more = [answer, ...older].at(-1)?.more ?? undefined;

  if (answer === undefined && sorry === undefined) {
    return <SkeletonLoader withSubSections />;
  }

  const entries = [answer, ...older]
    .flatMap((one) => one?.entries ?? [])
    .filter((entry) => !mail || (entry.did === 'linked' && isMail(entry)));
  const shown = entries.filter(
    (entry) =>
      mail || picked.length === 0 || picked.includes(groupOf(entry, id)),
  );
  const months = byMonth(shown);

  return (
    <StyledTimeline>
      {!mail && (
        <StyledActions>
          {entries.length > 0 && <Narrow record={id} />}
          <Begin record={id} kind={kind} />
        </StyledActions>
      )}
      {shown.length === 0 && (
        <EmptyState.Root>
          {entries.length === 0 && <AnimatedPlaceholder type="emptyTimeline" />}
          <EmptyState.Content>
            <EmptyState.Title>
              {mail
                ? t`No mail yet`
                : entries.length === 0
                  ? t`No activity yet`
                  : t`No matching activity`}
            </EmptyState.Title>
            <EmptyState.Description>
              {sorry ??
                (mail
                  ? t`What is written to the shared inbox and what is sent from here stands here.`
                  : entries.length === 0
                  ? t`There is no activity associated with this record.`
                  : t`No activity matches the selected types.`)}
            </EmptyState.Description>
          </EmptyState.Content>
        </EmptyState.Root>
      )}
      {months.map((month, nr) => {
        const at = new Date(month[0].at);
        const isNewYear =
          nr === 0 ||
          new Date(months[nr - 1][0].at).getFullYear() !== at.getFullYear();

        return (
          <div key={month[0].at}>
            <StyledMonth>
              {at.toLocaleString(i18n.locale, { month: 'long' })}{' '}
              {isNewYear && at.getFullYear()}
            </StyledMonth>
            <StyledEntries>
              {month.map((entry, line) => (
                <Entry
                  key={`${entry.at} ${entry.id} ${entry.did}`}
                  entry={entry}
                  record={id}
                  recordName={name}
                  me={`${me?.firstName ?? ''} ${me?.lastName ?? ''}`.trim()}
                  isLast={line === month.length - 1}
                  // The latest is what somebody comes for.
                  isUnfolded={mail && nr === 0 && line === 0}
                />
              ))}
            </StyledEntries>
          </div>
        );
      })}
      {more !== undefined && (
        <CustomResolverFetchMoreLoader
          key={more}
          loading={isLoading}
          onLastRowVisible={() => {
            if (isLoading) return;
            setIsLoading(true);
            ask(more)
              .then((one) => setOlder((all) => [...all, one]))
              .catch((error) => console.error(sentence(error)))
              .finally(() => setIsLoading(false));
          }}
        />
      )}
    </StyledTimeline>
  );
};

/** What has happened with a record: who, when, from what to what, and what was linked to it and taken off. */
const Timeline = ({ kind, row, block }: BlockProps) => (
  <Happening
    key={row.id}
    id={row.id}
    kind={kind.name}
    name={nameOf(kind, row)}
    mail={block.type === 'mail'}
  />
);

export default Timeline;

import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { type Choice, type Id } from 'scope';
import { IconPlus } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { ActivityList } from '@/activities/components/ActivityList';
import { SkeletonLoader } from '@/activities/components/SkeletonLoader';
import { TaskRow } from '@/activities/tasks/TaskRow';
import { useMayWrite, useStart } from '@/activities/useStart';
import { fieldOf, useKind } from '@/records/kinds';
import { useRows } from '@/records/seen';
import { ChoiceTag } from '@/records/Shown';
import { type Row } from '@/records/values';
import { AnimatedPlaceholder } from '@/ui/feedback/empty-state/components/AnimatedPlaceholder/AnimatedPlaceholder';
import { EmptyState } from '@/ui/feedback/empty-state/components/EmptyState';
import { type BlockProps } from '~/areas/area';

const StyledGroup = styled.div`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: 100%;
`;

const StyledName = styled.div<{ isFirst: boolean }>`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  margin-bottom: ${themeCssVariables.spacing[3]};
  margin-top: ${({ isFirst }) =>
    isFirst ? '0' : themeCssVariables.spacing[4]};
`;

const StyledBegin = styled.span`
  margin-left: auto;
`;

const StyledCount = styled.span`
  color: ${themeCssVariables.font.color.light};
`;

const FIELDS = ['title', 'body', 'state', 'due', 'about'];

const About = ({ id, kind }: { id: Id; kind: string }) => {
  const task = useKind('task');
  const mayWrite = useMayWrite('task', kind);
  const start = useStart();
  const { rows, sorry } = useRows('task', {
    fields: FIELDS,
    where: { field: 'about', is: id },
    order: ['-made_at'],
    limit: 500,
  });

  if (rows === undefined && sorry === undefined) return <SkeletonLoader />;

  const tasks = rows ?? [];
  const choices: Choice[] = fieldOf(task, 'state')?.choices ?? [];
  const states = [...choices.map(({ is }) => is), null];
  const begin = mayWrite && (
    <Button
      startIcon={<IconPlus />}
      onClick={() => void start('task', id)}
      variant="outline"
      size="sm"
    >{t`New task`}</Button>
  );
  const groups = states
    .map((state): [Choice, Row[]] => [
      choices.find(({ is }) => is === state) ?? { is: t`Empty` },
      tasks.filter((one) => (one.state ?? null) === state),
    ])
    .filter(([, some]) => some.length > 0);

  return (
    <>
      {tasks.length === 0 && (
        <EmptyState.Root>
          <AnimatedPlaceholder type="noTask" />
          <EmptyState.Content>
            <EmptyState.Title>{t`Mission accomplished!`}</EmptyState.Title>
            <EmptyState.Description>
              {sorry ?? t`All tasks addressed. Maintain the momentum.`}
            </EmptyState.Description>
          </EmptyState.Content>
          {begin}
        </EmptyState.Root>
      )}
      {groups.map(([choice, some], at) => (
        <StyledGroup key={choice.is}>
          <StyledName isFirst={at === 0}>
            <ChoiceTag choice={choice} />
            <StyledCount>{some.length}</StyledCount>
            {at === 0 && <StyledBegin>{begin}</StyledBegin>}
          </StyledName>
          <ActivityList>
            {some.map((one, nr) => (
              <TaskRow
                key={one.id}
                task={one}
                isLast={nr === some.length - 1}
                mayTick={task?.may.includes('change') ?? false}
              />
            ))}
          </ActivityList>
        </StyledGroup>
      ))}
    </>
  );
};

/** The tasks about a record, those that are to be done first. */
const Tasks = ({ kind, row }: BlockProps) => (
  <About key={row.id} id={row.id} kind={kind.name} />
);

export default Tasks;

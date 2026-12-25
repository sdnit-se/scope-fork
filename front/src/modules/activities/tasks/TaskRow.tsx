import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useContext } from 'react';
import { IconCalendar } from 'twenty-ui/icon';
import { Checkbox } from 'twenty-ui/primitives/input';
import { Card } from 'twenty-ui/primitives/surfaces';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

import { About } from '@/activities/About';
import { ActivityRow } from '@/activities/components/ActivityRow';
import { plain } from '@/activities/plain';
import { useSave } from '@/records/useSave';
import { type Row } from '@/records/values';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { UserContext } from '@/users/contexts/UserContext';
import { LinkifiedText } from '@/ui/field/display/components/LinkifiedText/LinkifiedText';
import { isBeforeToday } from '~/utils/date-utils';

const StyledLeft = styled.div`
  align-items: center;
  display: flex;
  flex: 1;
  overflow: hidden;
`;

const StyledTick = styled.div`
  display: flex;
`;

const StyledTitle = styled.div<{ isDone: boolean }>`
  color: ${themeCssVariables.font.color.primary};
  font-weight: ${themeCssVariables.font.weight.medium};
  overflow: hidden;
  padding: 0 ${themeCssVariables.spacing[2]} 1px;
  text-decoration: ${({ isDone }) => (isDone ? 'line-through' : 'none')};
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const StyledUntitled = styled.span`
  color: ${themeCssVariables.font.color.light};
`;

const StyledText = styled.div`
  color: ${themeCssVariables.font.color.tertiary};
  display: flex;
  max-width: calc(80% - ${themeCssVariables.spacing[2]});
  overflow: hidden;
  padding-bottom: 1px;
`;

const StyledRight = styled.div`
  align-items: center;
  display: flex;
  max-width: 50%;
  min-width: 0;
`;

const StyledDue = styled.div<{ isLate: boolean }>`
  align-items: center;
  color: ${({ isLate }) =>
    isLate
      ? themeCssVariables.font.color.danger
      : themeCssVariables.font.color.secondary};
  display: flex;
  flex-shrink: 0;
  gap: ${themeCssVariables.spacing[1]};
  padding-left: ${themeCssVariables.spacing[1]};
  white-space: nowrap;
`;

const StyledAbout = styled.div`
  display: flex;
  justify-content: flex-end;
  margin-left: ${themeCssVariables.spacing[2]};
  max-width: 200px;
  min-width: 0;
  overflow: clip;
`;

type TaskRowProps = { task: Row; isLast: boolean; mayTick: boolean };

export const TaskRow = ({ task, isLast, mayTick }: TaskRowProps) => {
  const theme = useTheme();
  const { i18n } = useLingui();
  const { timeZone } = useContext(UserContext);
  const save = useSave();
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const title = task.title as string | null;
  const due = task.due as string | null;
  const isDone = task.state === 'done';
  const [body = ''] = plain(task.body as string | null);

  return (
    <ActivityRow
      divider={!isLast}
      id={task.id}
      label={title ?? t`Task title`}
      onClick={() =>
        openRecordInSidePanel({ recordId: task.id, objectNameSingular: 'task' })
      }
    >
      <StyledLeft>
        <Card.Control
          render={<StyledTick />}
          onClick={(event) => event.stopPropagation()}
        >
          <Checkbox
            checked={isDone}
            disabled={!mayTick}
            shape="round"
            onCheckedChange={(is) =>
              void save('task', task.id, { state: is ? 'done' : 'todo' })
            }
          />
        </Card.Control>
        <StyledTitle isDone={isDone}>
          {title ?? <StyledUntitled>{t`Task title`}</StyledUntitled>}
        </StyledTitle>
        <Card.Control render={<StyledText />}>
          <OverflowingTextWithTooltip
            text={<LinkifiedText text={body} />}
            tooltipContent={body}
          />
        </Card.Control>
      </StyledLeft>
      <StyledRight>
        {due !== null && (
          <StyledDue isLate={!isDone && isBeforeToday(due, timeZone)}>
            <IconCalendar size={theme.icon.size.md} />
            {new Date(due).toLocaleDateString(i18n.locale, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone,
            })}
          </StyledDue>
        )}
        <Card.Control
          render={<StyledAbout />}
          onClick={(event) => event.stopPropagation()}
        >
          <About kind="task" item={task} />
        </Card.Control>
      </StyledRight>
    </ActivityRow>
  );
};

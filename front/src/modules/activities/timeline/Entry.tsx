import { styled } from '@linaria/react';
import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
import { type ReactNode, useState } from 'react';
import { type ActivityEntry as Happened, scope } from 'scope';
import { IconButton } from 'twenty-ui/components/input';
import {
  IconArrowBackUp,
  IconCalendarEvent,
  IconCheckbox,
  IconChevronDown,
  IconChevronUp,
  IconCirclePlus,
  IconClick,
  type IconComponent,
  IconEditCircle,
  IconLock,
  IconMail,
  IconNotes,
  IconPaperclip,
  IconPhone,
  IconRestore,
  IconTrash,
} from 'twenty-ui/icon';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { MOBILE_VIEWPORT, themeCssVariables, useTheme } from 'twenty-ui/theme';

import { headOf, plain } from '@/activities/plain';
import { When } from '@/activities/timeline/When';
import { fieldOf, useKind } from '@/records/kinds';
import { useRow } from '@/records/seen';
import { Shown } from '@/records/Shown';
import { useSorry } from '@/records/useSave';
import { isEmpty, type Row } from '@/records/values';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';
import { ConfirmationDialog } from '@/ui/layout/dialog/components/ConfirmationDialog';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { where } from '~/areas/measuring/where';
import { through, word } from '~/areas/word';

/** As high as the bar that the icons stand on is wide. */
export const SLOT = 28;

const StyledEntry = styled.div`
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  gap: ${themeCssVariables.spacing[4]};
  overflow: hidden;
  white-space: nowrap;
`;

const StyledLeft = styled.div`
  align-items: center;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: ${SLOT}px;
`;

const StyledIcon = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.tertiary};
  display: flex;
  flex-shrink: 0;
  height: ${SLOT}px;
  justify-content: center;
  z-index: 2;
`;

const StyledLine = styled.div`
  background: ${themeCssVariables.border.color.light};
  flex: 1;
  width: 2px;
  z-index: 2;
`;

const StyledWhat = styled.div<{ isLast: boolean }>`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[1]};
  margin-bottom: ${({ isLast }) =>
    isLast ? '0' : themeCssVariables.spacing[3]};
  min-width: 0;

  & [data-back] {
    opacity: 0;
  }

  &:hover [data-back],
  &:focus-within [data-back] {
    opacity: 1;
  }
`;

const StyledSaid = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  justify-content: space-between;
  min-height: ${SLOT}px;
`;

const StyledWords = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  min-width: 0;
  overflow: hidden;
`;

const StyledWhen = styled.div`
  align-items: center;
  display: flex;
  flex-shrink: 0;
  gap: ${themeCssVariables.spacing[1]};
`;

const StyledDid = styled.span`
  color: ${themeCssVariables.font.color.secondary};
`;

const StyledSubject = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
`;

const StyledName = styled.span`
  cursor: pointer;
  overflow: hidden;
  text-decoration: underline;
`;

const StyledCard = styled.div`
  background: ${themeCssVariables.background.secondary};
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.md};
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  margin: ${themeCssVariables.spacing[2]} 0 ${themeCssVariables.spacing[1]};
  max-width: 480px;
  overflow: hidden;
  padding: ${themeCssVariables.spacing[2]};

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    max-width: 300px;
  }
`;

const StyledText = styled.div`
  color: ${themeCssVariables.font.color.secondary};
  max-height: 200px;
  overflow: auto;
  white-space: pre-line;
`;

const StyledField = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  height: 24px;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
`;

const StyledQuiet = styled.span`
  color: ${themeCssVariables.font.color.tertiary};
`;

const StyledLinks = styled.div`
  color: ${themeCssVariables.font.color.secondary};
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  margin-top: -${themeCssVariables.spacing[1]};

  a {
    color: inherit;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

const ICONS: Record<string, IconComponent> = {
  clicked: IconClick,
  made: IconCirclePlus,
  changed: IconEditCircle,
  trashed: IconTrash,
  restored: IconRestore,
  note: IconNotes,
  call: IconPhone,
  meeting: IconCalendarEvent,
  email: IconMail,
  message: IconMail,
  reply: IconMail,
  thread: IconMail,
  task: IconCheckbox,
  file: IconPaperclip,
  sealed: IconLock,
};

/** A field with what it was and what it became. */
const Change = ({
  kind,
  change: { name, was, now },
}: {
  kind: string;
  change: Happened['fields'][number];
}) => {
  const field = fieldOf(useKind(kind), name);
  if (field === undefined) return null;
  const value = (one: unknown) => {
    const row: Row = { id: '', [name]: one };

    return isEmpty(field, row) ? undefined : (
      <Shown field={field} row={row} still />
    );
  };
  const before = value(was);

  return (
    <StyledField>
      <StyledQuiet>{word(field.words)}</StyledQuiet>
      {before}
      <StyledQuiet>→</StyledQuiet>
      {value(now) ?? <StyledQuiet>{t`Empty`}</StyledQuiet>}
    </StyledField>
  );
};

/** What somebody clicked on. The program before this one did not say what it was. */
const Links = ({ links }: { links: string[] }) => {
  const others = links.length - 1;

  return (
    links.length > 0 && (
      <StyledLinks>
        <a
          href={links[0]}
          target="_blank"
          rel="noopener noreferrer"
          title={links.join('\n')}
        >
          {where(links[0])}
        </a>
        {others > 0 && <span>{t`and ${others} more`}</span>}
      </StyledLinks>
    )
  );
};

/** That a mail was opened says little, so it is only hinted at. */
const Opened = ({ at }: { at: string }) => (
  <StyledQuiet
    title={t`Its pictures were fetched ${new Date(at).toLocaleString(i18n.locale)}. Many mail programs do that by themselves, so it may not have been read.`}
  >
    {t`· perhaps opened`}
  </StyledQuiet>
);

/** What stands in a note or a task, without opening it. */
const Text = ({ kind, id }: { kind: string; id: string }) => {
  const { row } = useRow(kind, id, ['body']);
  const body = row?.body as string | null | undefined;
  const text = plain(body).join('\n');

  return (
    <StyledText>
      {headOf(body).map((line) => (
        <div key={line}>
          <StyledQuiet>{line}</StyledQuiet>
        </div>
      ))}
      {text === '' && row ? <StyledQuiet>{t`Empty`}</StyledQuiet> : text}
    </StyledText>
  );
};

const Fold = ({ open, onTurn }: { open: boolean; onTurn: () => void }) => (
  <IconButton
    onClick={onTurn}
    aria-label={open ? t`Collapse details` : t`Expand details`}
    size="sm"
    variant="outline"
  >
    {open ? <IconChevronUp /> : <IconChevronDown />}
  </IconButton>
);

type EntryProps = {
  entry: Happened;
  /** The record whose timeline it stands on, and what that is called. */
  record: string;
  recordName: string;
  /** The name of whoever reads. */
  me: string;
  isLast: boolean;
  /** Whether what it holds is seen from the start. */
  isUnfolded?: boolean;
};

export const Entry = ({
  entry,
  record,
  recordName,
  me,
  isLast,
  isUnfolded = false,
}: EntryProps) => {
  const { did, kind, id, name, calls, fields } = entry;
  const theme = useTheme();
  const sorry = useSorry();
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const { openRoutedPageInSidePanel } = useOpenRoutedPageInSidePanel();
  const known = useKind(kind);
  const isOwn = id === record;
  // A confidential note says only that it is one. It is read where all of them stand, by whoever may, and erased there.
  const isSealed = kind === 'sealed';
  const [isOpen, setIsOpen] = useState(isOwn || isUnfolded);
  const label = word(known?.single ?? kind).toLowerCase();
  const seen = fields.filter(
    (change) => fieldOf(known, change.name) !== undefined,
  );
  const count = seen.length;
  const who =
    entry.who === null
      ? did === 'clicked'
        ? t`Somebody`
        : through(entry.via ?? 'Scope')
      : `${entry.who === me ? t`You` : entry.who}${entry.via ? ` (${through(entry.via)})` : ''}`;
  const subject = isOwn
    ? recordName
    : isSealed
      ? label
      : (name ?? t`Untitled`);
  const Icon =
    ICONS[
      did === 'linked' || did === 'unlinked' ? (entry.sort ?? kind) : did
    ] ?? IconEditCircle;

  const open = () =>
    isSealed
      ? openRoutedPageInSidePanel({
          path: `/recruitment/notes/${record}`,
          resetNavigationStack: true,
        })
      : openRecordInSidePanel({ recordId: id, objectNameSingular: kind });
  const what: ReactNode = isOwn ? (
    subject
  ) : (
    <StyledName
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={({ key }) => key === 'Enter' && open()}
    >
      <OverflowingTextWithTooltip text={subject} />
    </StyledName>
  );
  const passive = (words: string) => (
    <>
      {what}
      <StyledDid>{words}</StyledDid>
      <span>{who}</span>
    </>
  );
  const active = (words: string, more: ReactNode) => (
    <>
      <span>{who}</span>
      <StyledDid>{words}</StyledDid>
      {more}
    </>
  );
  const isWritten =
    did === 'linked' && known?.fields.some((one) => one.name === 'body');

  // An import, a merge or a change to all that was picked in a list is one call for many records, and is taken back whole.
  const [together, setTogether] = useState(1);
  const { openDialog } = useDialog();
  const dialogId = `take-back ${entry.at} ${id} ${did}`;
  const undo = { call: calls[0], also: calls.slice(1) };
  const takeBack = () => scope.act('undo', undo);
  const askFirst = async () => {
    const { changes } = await scope.act('undo', undo, { preview: true });
    // A link is no record to whoever reads.
    const records = changes.filter((one) => one.kind !== 'about');
    const { size } = new Set([id, ...records.map((one) => one.id)]);
    if (size === 1) return takeBack();
    setTogether(size);
    openDialog(dialogId);
  };

  const said = {
    made: () => passive(t`was created by`),
    trashed: () => passive(t`was deleted by`),
    restored: () => passive(t`was restored by`),
    // A mail stands there from when it came, by whoever wrote it.
    linked: () =>
      kind === 'message' || kind === 'reply'
        ? active(t`wrote`, what)
        : isSealed
          ? active(t`wrote a`, what)
          : entry.sort === 'email'
          ? active(t`kept the mail`, what)
          : active(t`linked a ${label}`, what),
    unlinked: () => active(t`took off a ${label}`, what),
    clicked: () => active(t`clicked in`, what),
    changed: () =>
      active(
        t`updated`,
        count === 1 && isOwn ? (
          <Change kind={kind} change={seen[0]} />
        ) : count > 0 ? (
          <>
            <StyledSubject>{t`${count} fields on ${subject}`}</StyledSubject>
            <Fold open={isOpen} onTurn={() => setIsOpen(!isOpen)} />
          </>
        ) : (
          what
        ),
      ),
  }[did];

  return (
    <StyledEntry data-row={`${entry.at} ${entry.id} ${entry.did}`}>
      <StyledLeft>
        <StyledIcon>
          <Icon size={theme.icon.size.md} />
        </StyledIcon>
        {!isLast && <StyledLine />}
      </StyledLeft>
      <StyledWhat isLast={isLast}>
        <StyledSaid>
          <StyledWords>
            {said()}
            {entry.opened && <Opened at={entry.opened} />}
            {entry.went === 'unsure' && (
              <StyledQuiet>· {t`Outcome unknown`}</StyledQuiet>
            )}
            {isWritten && (
              <Fold open={isOpen} onTurn={() => setIsOpen(!isOpen)} />
            )}
          </StyledWords>
          <StyledWhen>
            {calls.length > 0 && !isSealed && (
              <IconButton
                data-back
                size="sm"
                variant="ghost"
                aria-label={t`Take back`}
                onClick={() => void askFirst().catch(sorry)}
              >
                <IconArrowBackUp />
              </IconButton>
            )}
            <When at={entry.at} />
          </StyledWhen>
          {together > 1 && (
            <ConfirmationDialog
              dialogId={dialogId}
              title={t`Take back for ${together} records?`}
              subtitle={t`It was done together with changes to other records, and all ${together} go back to what they were.`}
              confirmButtonText={t`Take back`}
              confirmButtonColor="accent"
              onConfirmClick={() => void takeBack().catch(sorry)}
            />
          )}
        </StyledSaid>
        {did === 'clicked' && (
          <Links links={fields.map(({ now }) => String(now))} />
        )}
        {isOpen && isWritten && (
          <StyledCard>
            <Text kind={kind} id={id} />
          </StyledCard>
        )}
        {isOpen &&
          did === 'changed' &&
          (count > 1 || (count === 1 && !isOwn)) && (
            <StyledCard>
              {seen.map((change) => (
                <Change key={change.name} kind={kind} change={change} />
              ))}
            </StyledCard>
          )}
      </StyledWhat>
    </StyledEntry>
  );
};

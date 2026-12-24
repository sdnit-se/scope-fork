import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
import { type ReactNode, useState } from 'react';
import { Button, Checkbox, Dialog } from 'twenty-ui/primitives';
import { Dropdown } from 'twenty-ui/components';
import {
  IconArchive,
  IconChevronDown,
  IconClock,
  IconInbox,
  IconLock,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconTag,
} from 'twenty-ui/icon';
import { defaultLabels } from './getExampleReview';
import { Notice } from './MailSortingParts';
import { accountName, confirmation, statusBar } from './mailSortingStyles';
import { type Controls, type Mail, type Review } from './useMailSorting';

const actions = () => ({
  stop: [
    t`Pause sorting`,
    t`New mail will stay as it arrives. Labels already added stay in Gmail.`,
  ],
  undo: [
    t`Undo all sorting`,
    t`Pause sorting, remove the labels Scope added and return archived mail to your inbox? Messages you moved or relabelled yourself stay as they are.`,
  ],
  reconnect: [
    t`Reconnect Gmail`,
    t`Choose the same Google account and allow access again.`,
  ],
  disconnect: [
    t`Disconnect Gmail`,
    t`Sorting stops and the undo history is removed. Gmail and CRM sync stay as they are.`,
  ],
  start: [
    t`Turn on sorting`,
    t`Scope checks for new mail every five minutes, even when you close it.`,
  ],
});

export const AccountMenu = ({
  controls: { status, setDialog, busy },
}: {
  controls: Controls;
}) =>
  status?.account && (
    <Dropdown.Root type="menu">
      <Dropdown.Trigger
        render={
          <Button disabled={busy} size="sm" endIcon={<IconChevronDown />} />
        }
      >
        <span className={accountName} title={status.account}>
          {status.account}
        </span>
      </Dropdown.Trigger>
      <Dropdown.Content align="end">
        {!!status.undoCount && (
          <Dropdown.ActionItem onClick={() => setDialog('undo')}>
            {t`Undo all sorting`} ({status.undoCount})
          </Dropdown.ActionItem>
        )}
        <Dropdown.ActionItem onClick={() => setDialog('reconnect')}>
          {t`Reconnect Gmail`}
        </Dropdown.ActionItem>
        <Dropdown.ActionItem onClick={() => setDialog('disconnect')}>
          {t`Disconnect Gmail`}
        </Dropdown.ActionItem>
      </Dropdown.Content>
    </Dropdown.Root>
  );

export const StatusBar = ({ controls }: { controls: Controls }) => {
  const { status, busy, running, tab, preview, run, setDialog } = controls;
  if (!status?.account) return null;
  const { automatic, canLabel, retrying, interrupted, checkedAt } = status;
  const today = new Date().setHours(0, 0, 0, 0);
  const last = checkedAt
    ? i18n.date(new Date(checkedAt), {
        ...(checkedAt < today ? { dateStyle: 'short' } : {}),
        timeStyle: 'short',
        hour12: false,
      })
    : undefined;
  const state = interrupted
    ? 'interrupted'
    : !canLabel
      ? 'readonly'
      : !automatic
        ? 'paused'
        : retrying
          ? 'retrying'
          : 'active';
  const [title, detail] = {
    active: [
      t`Sorting new mail`,
      <>
        <span data-wide="">{t`Every 5 min`} · </span>
        {last ? t`Checked ${last}` : t`Watching your inbox`}
      </>,
    ],
    retrying: [
      t`Retrying soon`,
      t`Couldn’t check Gmail — retrying automatically`,
    ],
    interrupted: [t`Sorting paused`, t`Stopped after a problem`],
    paused: [t`Paused`, t`New mail stays in your inbox untouched`],
    readonly: [
      t`Read-only`,
      t`Nothing changes in Gmail until you turn sorting on`,
    ],
  }[state];
  const ready =
    tab === 'preview' &&
    typeof preview === 'object' &&
    !!preview?.previewId &&
    !controls.previewBlocked;
  const carded = tab === 'activity' && !status.history?.entries.length;
  return (
    <>
      <header className={statusBar} data-state={state}>
        <i aria-hidden="true" />
        <div role="status">
          <strong>{title}</strong>
          <small>{detail}</small>
        </div>
        {automatic ? (
          <>
            {!carded && (
              <Button
                size="sm"
                aria-label={t`Check now`}
                startIcon={<IconRefresh />}
                loading={running === 'checkNow'}
                disabled={busy}
                onClick={() => void run('checkNow')}
              >
                <span data-narrow="">{t`Check now`}</span>
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              aria-label={t`Pause`}
              startIcon={<IconPlayerPause />}
              disabled={busy}
              onClick={() => setDialog('stop')}
            >
              <span data-wide="">{t`Pause`}</span>
            </Button>
          </>
        ) : (
          status.available &&
          !carded && (
            <Button
              size="sm"
              variant="solid"
              color="accent"
              startIcon={<IconPlayerPlay />}
              disabled={
                busy ||
                (tab === 'preview' &&
                  (preview === undefined || controls.previewBlocked))
              }
              onClick={() => setDialog(ready ? 'start' : 'incoming')}
            >
              {t`Turn on sorting`}
            </Button>
          )
        )}
      </header>
      {interrupted && (
        <Notice
          tone="warning"
          action={
            !!status.undoCount && (
              <Button size="sm" onClick={() => setDialog('undo')}>
                {t`Undo all sorting`}
              </Button>
            )
          }
        >
          {t`Scope stopped sorting after a problem, so nothing else changes in Gmail. Check your labels, then turn sorting on again.`}
        </Notice>
      )}
    </>
  );
};

const Point = ({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) => (
  <li>
    {icon}
    <span>{children}</span>
  </li>
);

type ConfirmationProps = {
  controls: Controls;
  choices?: Mail[];
  input?: { config: NonNullable<Review['config']> };
};
export const Confirmation = ({
  controls: { status, dialog, setDialog, run, busy },
  choices = [],
  input,
}: ConfirmationProps) => {
  const [include, setInclude] = useState(false);
  const [future, setFuture] = useState(true);
  const plan = status?.plan;
  const action = plan || dialog === 'incoming' ? 'start' : dialog;
  if (!action) return null;
  const [title, description] = actions()[action];
  const count = plan?.count ?? choices.length;
  const leaving =
    plan?.leaving ?? choices.filter((item) => item.skipsInbox).length;
  const start = action === 'start';
  const config = input?.config ?? status?.config ?? { labels: defaultLabels() };
  const moving = config.labels
    .filter((label) => label.on && label.action === 'skipInbox')
    .map((label) => label.name)
    .join(', ');
  const newMail = plan?.future ?? future;
  const inbox = plan ? count > 0 : include;
  const cancel = () =>
    plan ? void run('cancel', { id: plan.id }) : setDialog(undefined);
  const confirm = () => {
    if (plan) return run('confirm', { id: plan.id });
    if (!start) return run(action);
    if (include) return run('start', { ...input, include, future });
    return run('incoming', { config });
  };
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) cancel();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop />
        <Dialog.Viewport>
          <div className={confirmation}>
            <Dialog.Popup>
              <Dialog.Header>
                <Dialog.Title>{title}</Dialog.Title>
                <Dialog.Description>{status?.account}</Dialog.Description>
              </Dialog.Header>
              <Dialog.Body>
                <div className="stack">
                  {!start && <p>{description}</p>}
                  {start && (
                    <>
                      {count > 0 && !plan && (
                        <label>
                          <Checkbox
                            checked={future}
                            disabled={busy}
                            onCheckedChange={setFuture}
                          />
                          {t`Sort new mail`}
                        </label>
                      )}
                      {newMail && (
                        <ul>
                          <Point icon={<IconClock size={16} />}>
                            {description}
                          </Point>
                          <Point
                            icon={
                              moving ? (
                                <IconArchive size={16} />
                              ) : (
                                <IconTag size={16} />
                              )
                            }
                          >
                            {moving
                              ? t`Mail labelled ${moving} may leave your inbox. Replies and starred mail stay.`
                              : t`New mail gets labels and stays in your inbox.`}
                          </Point>
                        </ul>
                      )}
                      {count > 0 && (
                        <label>
                          <Checkbox
                            checked={inbox}
                            disabled={!!plan || busy}
                            onCheckedChange={setInclude}
                          />
                          {t`Label inbox messages now (${count})`}
                        </label>
                      )}
                      <ul>
                        <Point icon={<IconInbox size={16} />}>
                          {!inbox
                            ? t`Existing mail stays as it is.`
                            : leaving
                              ? t`${leaving} will leave the inbox and stay under their labels.`
                              : t`They all stay in the inbox.`}
                        </Point>
                      </ul>
                      {!status?.canLabel && (
                        <aside>
                          <IconLock size={16} />
                          {t`Google asks for permission to manage mail, including sending. Sortera only reads mail and manages labels. You will confirm before anything changes.`}
                        </aside>
                      )}
                    </>
                  )}
                </div>
              </Dialog.Body>
              <Dialog.Footer>
                <Button disabled={busy} onClick={cancel}>{t`Cancel`}</Button>
                <Button
                  variant="solid"
                  color={action === 'disconnect' ? 'danger' : 'accent'}
                  disabled={start && !plan && !include && !future}
                  loading={busy}
                  onClick={() => void confirm()}
                >
                  {start
                    ? status?.canLabel
                      ? t`Turn on`
                      : t`Continue to Google`
                    : title}
                </Button>
              </Dialog.Footer>
            </Dialog.Popup>
          </div>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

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
import { Notice } from './MailSortingParts';
import { accountName, confirmation, statusBar } from './mailSortingStyles';
import { type Controls, type Mail } from './useMailSorting';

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
    t`Sorting stops, and your labels here and the undo history are removed. What is in Gmail stays as it is.`,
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
        {status.undoable > 0 && (
          <Dropdown.ActionItem onClick={() => setDialog('undo')}>
            {t`Undo all sorting`} ({status.undoable})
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
  const { status, busy, running, tab, preview, checkNow, setDialog } = controls;
  if (!status?.account) return null;
  const { sorts, changes, retrying, stopped } = status;
  const checkedAt = Date.parse(status.checkedAt ?? '');
  const today = new Date().setHours(0, 0, 0, 0);
  const last = checkedAt
    ? i18n.date(new Date(checkedAt), {
        ...(checkedAt < today ? { dateStyle: 'short' } : {}),
        timeStyle: 'short',
        hour12: false,
      })
    : undefined;
  const state = stopped
    ? 'interrupted'
    : !changes
      ? 'readonly'
      : !sorts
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
  const carded = tab === 'activity' && !status.entries.length;
  return (
    <>
      <header className={statusBar} data-state={state}>
        <i aria-hidden="true" />
        <div role="status">
          <strong>{title}</strong>
          <small>{detail}</small>
        </div>
        {sorts ? (
          <>
            {!carded && (
              <Button
                size="sm"
                aria-label={t`Check now`}
                startIcon={<IconRefresh />}
                loading={running === 'checkNow'}
                disabled={busy}
                onClick={() => void checkNow()}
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
        ) : stopped === 'access' ? (
          <Button
            size="sm"
            variant="solid"
            color="accent"
            startIcon={<IconRefresh />}
            disabled={busy}
            onClick={() => setDialog('reconnect')}
          >
            {t`Reconnect Gmail`}
          </Button>
        ) : (
          !carded && (
            <Button
              size="sm"
              variant="solid"
              color="accent"
              startIcon={<IconPlayerPlay />}
              disabled={
                busy ||
                (tab === 'preview' &&
                  (!preview?.readAt || controls.previewBlocked))
              }
              onClick={() => setDialog('start')}
            >
              {t`Turn on sorting`}
            </Button>
          )
        )}
      </header>
      {stopped && (
        <Notice
          tone="warning"
          action={
            status.undoable > 0 && (
              <Button size="sm" onClick={() => setDialog('undo')}>
                {t`Undo all sorting`}
              </Button>
            )
          }
        >
          {stopped === 'access'
            ? t`Google does not let Scope into your Gmail any more, so sorting has stopped. Reconnect it, and then turn sorting on again.`
            : stopped === 'forgotten'
              ? t`Gmail had forgotten how far Scope had come, so sorting has stopped. Turn it on again to go on from now. Mail that came in between is not sorted.`
              : t`Scope stopped sorting after a problem, so nothing else changes in Gmail. Check your labels, then turn sorting on again.`}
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

type ConfirmationProps = { controls: Controls; choices?: Mail[] };
export const Confirmation = ({
  controls,
  choices = [],
}: ConfirmationProps) => {
  const { status, plan, dialog, setDialog, busy } = controls;
  const [include, setInclude] = useState(false);
  const [future, setFuture] = useState(true);
  const action = plan ? 'start' : dialog;
  if (!action) return null;
  const [title, description] = actions()[action];
  const count = plan ? plan.picks.length : choices.length;
  const leaving = plan
    ? plan.leaving
    : choices.filter((mail) => mail.leaves).length;
  const start = action === 'start';
  const moving = (status?.labels ?? [])
    .filter((label) => label.on && label.leaves)
    .map((label) => label.name)
    .join(', ');
  const newMail = plan?.future ?? future;
  const inbox = plan ? count > 0 : include;
  const cancel = () => (plan ? controls.forgetPlan() : setDialog(undefined));
  const confirm = () => {
    if (action === 'stop') return controls.stop();
    if (action === 'undo') return controls.undoAll();
    if (action === 'disconnect') return controls.disconnect();
    if (action === 'reconnect') return controls.connect();

    return controls.start(
      plan ?? {
        // By hand it is as somebody chose. Otherwise it is decided once more, from what the model has said.
        picks: include
          ? choices.map(({ id, byHand, evidence }) =>
              byHand
                ? { message: id, labels: byHand }
                : {
                    message: id,
                    seen: evidence.seen,
                    scores: evidence.scores,
                  },
            )
          : [],
        leaving: include ? leaving : 0,
        future: newMail,
      },
    );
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
                      {!status?.changes && (
                        <aside>
                          <IconLock size={16} />
                          {t`Google asks for permission to manage mail, including sending. Scope only reads mail here and manages labels. You will confirm before anything changes.`}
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
                    ? status?.changes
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

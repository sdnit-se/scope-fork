import { t } from '@lingui/core/macro';
import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  AppPath,
  inboxItemKind,
  inboxView,
  type InboxItem,
  type InboxItemKind,
  type InboxItemPatch,
  type InboxView,
} from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import {
  IconInbox,
  IconForms,
  IconCheckbox,
  IconTargetArrow,
  IconMail,
  IconBriefcase,
  IconRefresh,
} from 'twenty-ui/icon';
import { Button, Skeleton } from 'twenty-ui/primitives';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import {
  Notice,
  Sheet,
  useWidth,
} from '@/settings/mail-sorting/MailSortingParts';
import { SubmissionDetailPanel } from '@/website-forms/SubmissionDetailPanel';
import { ReceivedTime } from '@/website-forms/SubmissionParts';
import {
  actions,
  detail,
  empty,
  pills,
  reading,
  split,
} from '@/website-forms/websiteFormsStyles';
import { useInbox } from './useInbox';
import { controls, inbox, list } from './inboxStyles';

const categories = () => ({
  website_submission: { label: t`Forms`, Icon: IconForms, open: t`Forms` },
  task: { label: t`Tasks`, Icon: IconCheckbox, open: t`Open task` },
  deal: { label: t`Deals`, Icon: IconTargetArrow, open: t`Open deal` },
  mail_sorting: {
    label: t`Mail sorting`,
    Icon: IconMail,
    open: t`Open Mail sorting`,
  },
  application: {
    label: t`Recruitment`,
    Icon: IconBriefcase,
    open: t`Open application`,
  },
});

export const snoozeUntil = (preset: string, now = new Date()) => {
  const date = new Date(now);
  if (preset === 'later') {
    date.setHours(23, 59, 59, 999);
    return new Date(
      Math.min(date.getTime(), now.getTime() + 3 * 3600000),
    ).toISOString();
  }
  date.setDate(
    now.getDate() + (preset === 'monday' ? 8 - (now.getDay() || 7) : 1),
  );
  date.setHours(9, 0, 0, 0);
  return date.toISOString();
};

const description = (item: InboxItem) => {
  if (item.mailSorting)
    return item.mailSorting.interrupted
      ? t`Mail sorting is paused`
      : t`Mail sorting needs attention`;
  if (item.task) return item.task.status === 'TODO' ? t`To do` : t`In progress`;
  return item.detail.replaceAll('_', ' ');
};

type Change = InboxItemPatch | 'complete';
type RecordDetailProps = { item: InboxItem; change: (patch: Change) => void };
const RecordDetail = ({ item, change }: RecordDetailProps) => {
  const { label, open } = categories()[item.kind];
  const { task, mailSorting } = item;
  return (
    <article className={detail}>
      <header>
        <span>{label}</span>
        <h2>{item.title || label}</h2>
        {task?.personId ? (
          <div>
            <Link to={'/object/person/' + task.personId}>
              {task.personName || t`Open contact`}
            </Link>
            {task.companyName}
          </div>
        ) : (
          <span>{item.subtitle}</span>
        )}
      </header>
      <dl>
        <dt>{item.task || mailSorting ? t`Status` : t`Stage`}</dt>
        <dd>{description(item)}</dd>
        {item.dueAt && (
          <>
            <dt>
              {item.deal
                ? t`Close date`
                : item.application
                  ? t`Next review`
                  : t`Due date`}
            </dt>
            <dd>
              <ReceivedTime value={item.dueAt} exact />
            </dd>
          </>
        )}
        {mailSorting && (
          <>
            <dt>{t`Failed attempts`}</dt>
            <dd>{mailSorting.failures}</dd>
          </>
        )}
      </dl>
      <div className={actions}>
        {task && (
          <Button
            color="accent"
            variant="solid"
            onClick={() => change('complete')}
          >{t`Mark done`}</Button>
        )}
        <Link to={item.href}>{open}</Link>
      </div>
    </article>
  );
};

type InboxControlsProps = RecordDetailProps;
const InboxControls = ({ item, change }: InboxControlsProps) => {
  const snooze = t({ message: 'Snooze', context: 'Personal inbox' });
  return (
    <div className={controls}>
      {item.dismissed ? (
        <Button
          onClick={() => change({ action: 'undismiss' })}
        >{t`Restore`}</Button>
      ) : (
        <>
          {item.snoozedUntil ? (
            <>
              <ReceivedTime value={item.snoozedUntil} exact />
              <Button
                onClick={() => change({ action: 'unsnooze' })}
              >{t`Move to inbox`}</Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                onClick={() =>
                  change({ action: item.unread ? 'read' : 'unread' })
                }
              >
                {item.unread ? t`Mark as read` : t`Mark as unread`}
              </Button>
              <select
                aria-label={snooze}
                value=""
                onChange={(event) =>
                  change({
                    action: 'snooze',
                    snoozedUntil: snoozeUntil(event.target.value),
                  })
                }
              >
                <option value="" disabled>
                  {snooze}
                </option>
                <option value="later">{t`Later today`}</option>
                <option value="tomorrow">{t`Tomorrow at 09:00`}</option>
                <option value="monday">{t`Next Monday`}</option>
              </select>
            </>
          )}
          <Button
            variant="ghost"
            onClick={() =>
              change({ action: 'dismiss', fingerprint: item.fingerprint })
            }
          >{t`Dismiss`}</Button>
        </>
      )}
    </div>
  );
};

export const InboxPage = () => {
  const navigate = useNavigate();
  const { itemKey } = useParams<{ itemKey: string }>();
  const [params] = useSearchParams();
  const view = inboxView.safeParse(params.get('view')).data ?? 'active';
  const kind = inboxItemKind.safeParse(params.get('kind')).data;
  const query = new URLSearchParams({ view, ...(kind && { kind }) }).toString();
  const { data, loading, failed, saveFailed, refresh, mutate } =
    useInbox(query);
  const rows = data?.items ?? [];
  const item = rows.find((row) => row.key === itemKey);
  const [width, measure] = useWidth();
  const mobile = width < 760;
  const queue = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const labels = categories();
  const views: Record<InboxView, string> = {
    active: t`Inbox`,
    snoozed: t({ message: 'Snoozed', context: 'Personal inbox' }),
    dismissed: t({ message: 'Dismissed', context: 'Personal inbox' }),
  };
  const filter = (next: InboxView, category?: InboxItemKind) => {
    const search = new URLSearchParams();
    if (next !== 'active') search.set('view', next);
    if (category) search.set('kind', category);
    void navigate(
      { pathname: AppPath.Inbox, search: search.toString() },
      { replace: true },
    );
  };
  const open = (key: string) =>
    void navigate(
      {
        pathname: getAppPath(AppPath.InboxItem, { itemKey: key }),
        search: params.toString(),
      },
      { replace: !!itemKey },
    );
  const close = () => filter(view, kind);
  const selected = item?.key;
  const markRead = useEffectEvent(() => {
    if (item?.unread) mutate(item, { action: 'read' });
  });
  useEffect(() => {
    if (selected) markRead();
  }, [selected]);
  const change = (patch: Change) => {
    if (!item) return;
    mutate(item, patch);
    if (patch === 'complete' || !['read', 'unread'].includes(patch.action))
      close();
  };

  // oxlint-disable-next-line twenty/no-state-useref -- A late form save must never navigate away from another selection.
  const viewing = useRef<string | null>(null);
  const selection = query + '|' + selected;
  useLayoutEffect(() => {
    viewing.current = selection;
    return () => {
      viewing.current = null;
    };
  }, [selection]);
  const formChanged = (remove: boolean) => {
    if (viewing.current === selection && remove) close();
    refresh();
  };

  const keydown = useEffectEvent((event: KeyboardEvent) => {
    const { target } = event;
    if (
      mobile ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      !(target instanceof HTMLElement) ||
      target.closest(
        'input,textarea,select,[contenteditable=true],[role=dialog],[role=menu],dialog',
      )
    )
      return;
    const key = event.key.toLowerCase();
    if (key === 'j' || key === 'k') {
      const index = rows.findIndex((row) => row.key === selected);
      const next = Math.max(
        0,
        Math.min(rows.length - 1, index + (key === 'j' ? 1 : -1)),
      );
      const row = rows.at(next);
      if (!row) return;
      queue.current
        ?.querySelectorAll<HTMLButtonElement>('button')
        [next]?.focus();
      open(row.key);
    } else if (!item) return;
    else if (
      key === 'enter' &&
      (queue.current?.contains(target) || target === document.body)
    )
      pane.current?.focus();
    else if (view !== 'active' || event.repeat) return;
    else if (key === 'e')
      change(
        item.task
          ? 'complete'
          : { action: 'dismiss', fingerprint: item.fingerprint },
      );
    else if (key === 'h')
      change({ action: 'snooze', snoozedUntil: snoozeUntil('tomorrow') });
    else if (key === 'u') change({ action: item.unread ? 'read' : 'unread' });
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keydown(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);
  const saveError = saveFailed && (
    <Notice tone="warning">{t`Could not save your change. Check your permissions and try again.`}</Notice>
  );
  const panel = item && data && (
    <>
      {mobile && saveError}
      <InboxControls item={item} change={change} />
      {item.submission ? (
        <SubmissionDetailPanel
          key={item.key}
          submission={item.submission}
          members={data.members}
          onChange={(updated) =>
            formChanged(
              updated.triageState !== 'open' ||
                updated.task?.assigneeId !== item.submission?.task?.assigneeId,
            )
          }
          onRequeue={() => formChanged(true)}
        />
      ) : (
        <RecordDetail item={item} change={change} />
      )}
    </>
  );
  return (
    <PageCardLayout
      header={
        <PageCardHeader icon={<IconInbox size={18} />} title={t`Inbox`} />
      }
    >
      <div className={inbox} ref={measure}>
        <nav aria-label={t`Inbox`}>
          <div className={pills}>
            {inboxView.options.map((name) => (
              <button
                key={name}
                aria-pressed={name === view}
                onClick={() => filter(name)}
              >
                {views[name]}
                {name === 'active' && data && <b>{data.counts.unread}</b>}
              </button>
            ))}
          </div>
          <Button
            variant="ghost"
            disabled={loading}
            onClick={refresh}
            aria-label={t`Refresh`}
          >
            <IconRefresh size={16} />
          </Button>
        </nav>
        {kind || data?.items.length ? (
          <nav aria-label={t`Category`}>
            <div className={pills}>
              <button
                aria-pressed={!kind}
                onClick={() => filter(view)}
              >{t`All`}</button>
              {inboxItemKind.options
                .filter((name) => name === kind || !!data?.counts.byKind[name])
                .map((name) => (
                  <button
                    key={name}
                    aria-pressed={kind === name}
                    onClick={() => filter(view, name)}
                  >
                    {labels[name].label}
                  </button>
                ))}
            </div>
          </nav>
        ) : null}
        {failed && (
          <Notice
            tone="warning"
            action={<Button onClick={refresh}>{t`Try again`}</Button>}
          >{t`Could not load your inbox.`}</Notice>
        )}
        {(!mobile || !panel) && saveError}
        {data?.warnings.includes('forms_unavailable') && (
          <Notice tone="warning">{t`Website forms are temporarily unavailable.`}</Notice>
        )}
        <div className={split} data-mobile={mobile}>
          <div className={list} ref={queue} aria-busy={loading}>
            {rows.map((row) => {
              const { Icon, label } = labels[row.kind];
              return (
                <button
                  key={row.key}
                  aria-pressed={selected === row.key}
                  data-unread={row.unread}
                  data-urgent={row.urgent}
                  onClick={() => open(row.key)}
                >
                  <span>
                    <Icon size={15} />
                    {label}
                    {row.unread && <i aria-label={t`Unread`} />}
                    <ReceivedTime
                      value={row.snoozedUntil ?? row.dueAt ?? row.occurredAt}
                    />
                  </span>
                  <strong>{row.title || label}</strong>
                  <span>{row.subtitle || description(row)}</span>
                </button>
              );
            })}
            {!rows.length &&
              (loading ? (
                <div className={empty}>
                  <Skeleton width="80%" height={14} />
                  <Skeleton width="50%" height={12} />
                </div>
              ) : (
                data && (
                  <div className={empty}>
                    {view === 'active' && !kind
                      ? t`All caught up.`
                      : t`No matching items.`}
                  </div>
                )
              ))}
          </div>
          {mobile ? (
            panel && (
              <Sheet
                label={item.title || labels[item.kind].label}
                onClose={close}
              >
                {panel}
              </Sheet>
            )
          ) : (
            <div className={reading} ref={pane} tabIndex={-1} key={selected}>
              {panel ||
                (!!rows.length && (
                  <div
                    className={empty}
                  >{t`Select an item to see details.`}</div>
                ))}
            </div>
          )}
        </div>
      </div>
    </PageCardLayout>
  );
};

import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { type InboxItem as Item } from 'scope';
import { doNotTranslate } from 'twenty-shared/i18n';
import { AppPath, SettingsPath } from 'twenty-shared/types';
import { getAppPath, getSettingsPath } from 'twenty-shared/utils';
import {
  IconInbox,
  IconForms,
  IconCheckbox,
  IconTargetArrow,
  IconBriefcase,
  IconClick,
  IconMail,
  IconRefresh,
  IconAlertTriangle,
} from 'twenty-ui/icon';
import { Button, Skeleton } from 'twenty-ui/primitives';
import { useMediaQuery } from 'twenty-ui/utilities';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import {
  Notice,
  Sheet,
} from '@/settings/mail-sorting/MailSortingParts';
import { isNavigationDrawerExpandedState } from '@/ui/navigation/states/isNavigationDrawerExpanded';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { SubmissionById } from '@/website-forms/SubmissionDetailPanel';
import { ReceivedTime } from '@/website-forms/SubmissionParts';
import {
  actions,
  detail,
  empty,
  pills,
  reading,
  split,
} from '@/website-forms/websiteFormsStyles';
import { where } from '~/areas/measuring/where';
import { word } from '~/areas/word';
import { mark, type Mark, useInbox, type View, viewOf } from './useInbox';
import { controls, inbox, list } from './inboxStyles';

/** How long a day is when it is written without a time. */
const DAY = '2026-12-24'.length;
/**
 * Up to how wide a window what is open has less than 760 pixels with the list, beside a menu that is open or folded. It goes by the window,
 * since a side panel takes room too, and the sheet that is there instead would lie over it and the search in it.
 */
const NARROW = {
  open: doNotTranslate('(max-width: 1029px)'),
  folded: doNotTranslate('(max-width: 857px)'),
};
const VIEWS: View[] = ['active', 'snoozed', 'dismissed'];
const categories = () => ({
  submission: { label: t`Forms`, Icon: IconForms, open: t`Open form` },
  task: { label: t`Tasks`, Icon: IconCheckbox, open: t`Open task` },
  deal: { label: t`Deals`, Icon: IconTargetArrow, open: t`Open deal` },
  application: {
    label: t`Recruitment`,
    Icon: IconBriefcase,
    open: t`Open application`,
  },
  click: { label: t`Clicks`, Icon: IconClick, open: t`Open the mail` },
  connection: {
    label: t`Mail sorting`,
    Icon: IconMail,
    open: t`Open Mail sorting`,
  },
  job: { label: t`Did not go through`, Icon: IconAlertTriangle, open: '' },
});
type Category = keyof ReturnType<typeof categories>;
const CATEGORIES: Category[] = [
  'submission',
  'task',
  'deal',
  'application',
  'click',
  'connection',
  'job',
];
const isCategory = (kind: string | null): kind is Category =>
  CATEGORIES.some((one) => one === kind);
const categoryOf = ({ kind }: Item) =>
  categories()[isCategory(kind) ? kind : 'job'];

/** What somebody left to be done, by the name of the operation. */
const jobs: Record<string, () => string> = {
  'letter.send': () => t`A letter that was to be sent`,
  'reply.send': () => t`A reply that was to be sent`,
  'mail.fetch': () => t`A mail that has come and cannot be fetched`,
};
const titleOf = (item: Item) =>
  (item.kind === 'job' ? jobs[item.title]?.() : item.title) ||
  categoryOf(item).label;

const addressOf = ({ kind, id }: Item) =>
  kind === 'submission'
    ? getAppPath(AppPath.FormSubmission, { submissionId: id })
    : kind === 'connection'
      ? getSettingsPath(SettingsPath.MailSorting)
      : kind === 'job'
        ? undefined
        : getAppPath(AppPath.RecordShowPage, {
            // What somebody clicked in is a note.
            objectNameSingular: kind === 'click' ? 'note' : kind,
            objectRecordId: id,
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

const stateOf = ({ kind, state }: Item) =>
  kind === 'click'
    ? state
      ? where(state)
      : t`A link in the mail`
    : kind !== 'job'
      ? word(state)
    : state === 'unsure'
      ? t`Nobody knows whether it was done`
      : state === 'stopped'
        ? t`Given up`
        : t`Tried again later`;

type RecordDetailProps = { item: Item; change: (how: Mark) => void };
const RecordDetail = ({ item, change }: RecordDetailProps) => {
  const { label, open } = categoryOf(item);
  const address = addressOf(item);
  return (
    <article className={detail}>
      <header>
        <span>{label}</span>
        <h2>{titleOf(item)}</h2>
        {item.person ? (
          <div>
            <Link
              to={getAppPath(AppPath.RecordShowPage, {
                objectNameSingular: 'person',
                objectRecordId: item.person,
              })}
            >
              {item.about || t`Open contact`}
            </Link>
          </div>
        ) : (
          <span>{word(item.about)}</span>
        )}
      </header>
      <dl>
        <dt>
          {item.kind === 'deal' || item.kind === 'application'
            ? t`Stage`
            : item.kind === 'click'
              ? t`Clicked on`
              : t`Status`}
        </dt>
        <dd>{stateOf(item)}</dd>
        {item.due && (
          <>
            <dt>
              {item.kind === 'deal'
                ? t`Close date`
                : item.kind === 'application'
                  ? t`Next review`
                  : t`Due date`}
            </dt>
            <dd>
              {item.due.length > DAY ? (
                <ReceivedTime value={item.due} exact />
              ) : (
                <time dateTime={item.due}>
                  {new Date(`${item.due}T00:00`).toLocaleDateString(
                    i18n.locale,
                    { dateStyle: 'medium' },
                  )}
                </time>
              )}
            </dd>
          </>
        )}
      </dl>
      {item.kind === 'click' && (
        <p>{t`It leaves the inbox by itself when you have written to them, or noted a call or a meeting.`}</p>
      )}
      <div className={actions}>
        {item.kind === 'task' && (
          <Button
            color="accent"
            variant="solid"
            onClick={() => change('done')}
          >{t`Mark done`}</Button>
        )}
        {address && <Link to={address}>{open}</Link>}
      </div>
    </article>
  );
};

const InboxControls = ({ item, change }: RecordDetailProps) => {
  const snooze = t`Snooze`;
  return (
    <div className={controls}>
      {item.dismissed ? (
        <Button onClick={() => change({ back: true })}>{t`Restore`}</Button>
      ) : (
        <>
          {item.until ? (
            <>
              <ReceivedTime value={item.until} exact />
              <Button
                onClick={() => change({ back: true })}
              >{t`Move to inbox`}</Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                onClick={() => change({ read: !item.read })}
              >
                {item.read ? t`Mark as unread` : t`Mark as read`}
              </Button>
              <select
                aria-label={snooze}
                value=""
                onChange={(event) =>
                  change({ until: snoozeUntil(event.target.value) })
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
            onClick={() => change({ dismissed_as: item.facts })}
          >{t`Dismiss`}</Button>
        </>
      )}
    </div>
  );
};

const InboxPage = () => {
  const navigate = useNavigate();
  const { itemKey } = useParams<{ itemKey: string }>();
  const [params] = useSearchParams();
  const view = VIEWS.find((one) => one === params.get('view')) ?? 'active';
  const asked = params.get('kind');
  const kind = isCategory(asked) ? asked : undefined;
  const { answer, sorry, refresh } = useInbox();
  const [refused, setRefused] = useState<string>();
  const inView = answer?.items.filter((one) => viewOf(one) === view) ?? [];
  const rows = inView.filter((one) => !kind || one.kind === kind);
  const item = rows.find((row) => row.what === itemKey);
  const menu = useAtomStateValue(isNavigationDrawerExpandedState);
  const mobile = useMediaQuery(menu ? NARROW.open : NARROW.folded);
  const queue = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const labels = categories();
  const views: Record<View, string> = {
    active: t`Inbox`,
    snoozed: t`Snoozed`,
    dismissed: t`Dismissed`,
  };
  const filter = (next: View, category?: Category) => {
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
  const selected = item?.what;
  useLayoutEffect(() => {
    if (pane.current) pane.current.scrollTop = 0;
  }, [selected]);
  const save = async (one: Item, how: Mark) => setRefused(await mark(one, how));
  const markRead = useEffectEvent(() => {
    if (item && !item.read) void save(item, { read: true });
  });
  useEffect(() => {
    if (selected) markRead();
  }, [selected]);
  const change = (how: Mark) => {
    if (!item) return;
    void save(item, how);
    if (how === 'done' || how.read === undefined) close();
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
    const buttons = Array.from(queue.current?.querySelectorAll('button') ?? []);
    const index = buttons.findIndex((button) => button === target);
    if (key === 'j' || key === 'k') {
      const position =
        index >= 0 ? index : rows.findIndex((row) => row.what === selected);
      const next = Math.max(
        0,
        Math.min(rows.length - 1, position + (key === 'j' ? 1 : -1)),
      );
      const row = rows.at(next);
      if (!row) return;
      buttons[next]?.focus();
      open(row.what);
    } else if (key === 'enter' && (index >= 0 || target === document.body)) {
      const row = index >= 0 ? rows.at(index) : item;
      if (!row) return;
      if (row.what !== selected) open(row.what);
      pane.current?.focus();
    } else if (
      !item ||
      view !== 'active' ||
      event.repeat ||
      (index >= 0 && rows[index]?.what !== selected)
    )
      return;
    else if (key === 'e')
      change(item.kind === 'task' ? 'done' : { dismissed_as: item.facts });
    else if (key === 'h') change({ until: snoozeUntil('tomorrow') });
    else if (key === 'u') change({ read: !item.read });
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keydown(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);
  const saveError = refused && <Notice tone="warning">{refused}</Notice>;
  const panel = item && (
    <>
      {mobile && saveError}
      <InboxControls item={item} change={change} />
      {item.kind === 'submission' ? (
        <SubmissionById key={item.id} id={item.id} />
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
      <div className={inbox}>
        <nav aria-label={t`Inbox`}>
          <div className={pills}>
            {VIEWS.map((name) => (
              <button
                key={name}
                aria-pressed={name === view}
                onClick={() => filter(name)}
              >
                {views[name]}
                {name === 'active' && answer && <b>{answer.unread}</b>}
              </button>
            ))}
          </div>
          <Button variant="ghost" onClick={refresh} aria-label={t`Refresh`}>
            <IconRefresh size={16} />
          </Button>
        </nav>
        {kind || inView.length ? (
          <nav aria-label={t`Category`}>
            <div className={pills}>
              <button
                aria-pressed={!kind}
                onClick={() => filter(view)}
              >{t`All`}</button>
              {CATEGORIES.filter(
                (name) =>
                  name === kind || inView.some((one) => one.kind === name),
              ).map((name) => (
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
        {sorry && (
          <Notice
            tone="warning"
            action={<Button onClick={refresh}>{t`Try again`}</Button>}
          >
            {sorry}
          </Notice>
        )}
        {(!mobile || !panel) && saveError}
        {!!answer?.missing.length && (
          <Notice tone="warning">
            {t`Your role does not let you see everything that may wait for you.`}
          </Notice>
        )}
        <div className={split} data-mobile={mobile}>
          <div className={list} ref={queue} aria-busy={!answer}>
            {rows.map((row) => {
              const { Icon, label } = categoryOf(row);
              const when = row.until ?? row.due ?? row.at;
              return (
                <button
                  key={row.what}
                  data-row={row.what}
                  aria-pressed={selected === row.what}
                  data-unread={!row.read}
                  data-urgent={row.late}
                  onClick={() => open(row.what)}
                >
                  <span>
                    <Icon size={15} />
                    {label}
                    {!row.read && <i aria-label={t`Unread`} />}
                    {when && <ReceivedTime value={when} />}
                  </span>
                  <strong>{titleOf(row)}</strong>
                  <span>{word(row.about) || stateOf(row)}</span>
                </button>
              );
            })}
            {!rows.length &&
              (!answer ? (
                <div className={empty}>
                  <Skeleton width="80%" height={14} />
                  <Skeleton width="50%" height={12} />
                </div>
              ) : (
                <div className={empty}>
                  {view === 'active' && !kind
                    ? t`All caught up.`
                    : t`No matching items.`}
                </div>
              ))}
          </div>
          {mobile ? (
            panel && (
              <Sheet label={titleOf(item)} onClose={close}>
                {panel}
              </Sheet>
            )
          ) : (
            <div className={reading} ref={pane} tabIndex={-1}>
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

export default InboxPage;

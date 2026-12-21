import { t } from '@lingui/core/macro';
import {
  startTransition,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AppPath,
  isInboxForm,
  type WebsiteSubmissionsPage,
} from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { IconForms, IconSearch } from 'twenty-ui/icon';
import { Button, Skeleton, Tabs } from 'twenty-ui/primitives';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import {
  Notice,
  Sheet,
  useWidth,
} from '@/settings/mail-sorting/MailSortingParts';
import { ActiveForms } from './ActiveForms';
import { SubmissionDetailPanel } from './SubmissionDetailPanel';
import {
  formName,
  ReceivedTime,
  senderName,
  SubmissionStatus,
} from './SubmissionParts';
import {
  initialFilters,
  type Filters,
  useWebsiteForms,
} from './useWebsiteForms';
import {
  page,
  toolbar,
  pills,
  split,
  queue,
  reading,
  empty,
} from './websiteFormsStyles';

type SubmissionFiltersProps = {
  filters: Filters;
  data?: WebsiteSubmissionsPage;
  update: (changes: Partial<Filters>) => void;
  search: React.RefObject<HTMLInputElement | null>;
};
const SubmissionFilters = ({
  filters,
  data,
  update,
  search,
}: SubmissionFiltersProps) => {
  const [input, setInput] = useState(filters.q);
  const commit = useEffectEvent((q: string) => update({ q }));
  useEffect(() => {
    if (input === filters.q) return;
    const timer = setTimeout(() => commit(input), 300);
    return () => clearTimeout(timer);
  }, [input, filters.q]);

  const counts = data?.counts;
  const forms = new Map<string, string>();
  const excluded = new Set(['shebang-site:career']);
  for (const form of data?.activeForms ?? []) {
    if (!form.sourceFormId) continue;
    if (isInboxForm(form)) forms.set(form.sourceFormId, form.name);
    else excluded.add(form.sourceFormId);
  }
  for (const source of Object.keys(counts?.byForm ?? {})) {
    if (!forms.has(source) && !excluded.has(source)) forms.set(source, source);
  }
  const views: [Filters['view'], string][] = [
    ['open', t`To handle`],
    ['all', t`All`],
    ['held', t`Needs review`],
    ['handled', t({ message: 'Done', context: 'Website forms' })],
    ['spam', t`Spam`],
  ];
  return (
    <div className={toolbar}>
      <div className={pills}>
        {views.map(([view, label]) =>
          view === 'held' && !counts?.held && filters.view !== 'held' ? null : (
            <button
              key={view}
              aria-pressed={view === filters.view}
              onClick={() => update({ view })}
            >
              {label}
              {view === 'open' && counts && <b>{counts.open}</b>}
            </button>
          ),
        )}
      </div>
      <label>
        <IconSearch size={16} />
        <input
          ref={search}
          type="search"
          maxLength={500}
          aria-label={t`Search submissions`}
          placeholder={t`Search submissions`}
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
      </label>
      <div className={pills}>
        <button
          aria-pressed={!filters.sourceFormId}
          onClick={() => update({ sourceFormId: '', event: '' })}
        >{t`All forms`}</button>
        {Array.from(forms, ([sourceFormId, name]) => (
          <button
            key={sourceFormId}
            aria-pressed={filters.sourceFormId === sourceFormId}
            onClick={() => update({ sourceFormId, event: '' })}
          >
            {name}
          </button>
        ))}
      </div>
      {(!!counts?.events.length || filters.event) && (
        <select
          aria-label={t({ message: 'Event', context: 'Website forms' })}
          value={filters.event}
          onChange={(event) => update({ event: event.target.value })}
        >
          <option value="">{t`All events`}</option>
          {filters.event &&
            !counts?.events.some((event) => event.name === filters.event) && (
              <option value={filters.event}>{filters.event}</option>
            )}
          {counts?.events.map((event) => (
            <option key={event.name} value={event.name}>
              {event.name} ({event.count})
            </option>
          ))}
        </select>
      )}
    </div>
  );
};

export const WebsiteFormsPage = () => {
  const [tab, setTab] = useState('incoming');
  const incoming = tab === 'incoming';
  const [filters, setFilters] = useState(initialFilters);
  const { submissionId } = useParams<{ submissionId: string }>();
  const navigate = useNavigate();
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const [width, measure] = useWidth();
  const mobile = width < 760;
  const {
    data,
    loading,
    reconciling,
    failed,
    selected,
    change,
    changeOwner,
    more,
    refresh,
  } = useWebsiteForms(
    incoming ? filters : { ...initialFilters, view: 'all' },
    incoming ? submissionId : undefined,
    incoming,
  );
  const rows = data?.submissions ?? [];
  const item = submissionId ? selected : mobile ? undefined : rows[0];
  // oxlint-disable-next-line twenty/no-state-useref -- Only guards navigation from in-flight requests.
  const viewing = useRef<string | null>(null);
  const viewKey = JSON.stringify([tab, filters, item?.id, submissionId]);
  useLayoutEffect(() => {
    viewing.current = viewKey;
    return () => {
      viewing.current = null;
    };
  }, [viewKey]);

  const open = (id: string) =>
    void navigate(getAppPath(AppPath.FormSubmission, { submissionId: id }));
  const close = () => void navigate(AppPath.Forms, { replace: true });
  const update = (changes: Partial<Filters>) => {
    if (submissionId) close();
    setFilters((current) => ({ ...current, ...changes }));
  };

  const keydown = useEffectEvent((event: KeyboardEvent) => {
    const { target, key } = event;
    if (
      !incoming ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      !(target instanceof HTMLElement) ||
      target.closest(
        'input,textarea,select,[contenteditable=true],[role=dialog],[role=menu]',
      )
    )
      return;
    const buttons = Array.from(
      list.current?.querySelectorAll<HTMLButtonElement>('[data-submission]') ??
        [],
    );
    const index = buttons.findIndex((button) => button === target);
    if (key === '/') search.current?.focus();
    else if (key === 'j' || key === 'k') {
      const position =
        index >= 0 ? index : rows.findIndex((row) => row.id === item?.id);
      const next = Math.max(
        0,
        Math.min(rows.length - 1, position + (key === 'j' ? 1 : -1)),
      );
      buttons[next]?.focus();
      if (!mobile && rows.length) open(rows[next].id);
    } else if (key === 'Enter' && (index >= 0 || target === document.body)) {
      const row = index >= 0 ? rows.at(index) : (item ?? rows.at(0));
      if (row) open(row.id);
      if (!mobile) pane.current?.focus();
    } else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keydown(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);
  const panel = item && data && (
    <SubmissionDetailPanel
      key={item.id}
      submission={item}
      members={data.members}
      onChange={(updated) => {
        startTransition(() => {
          if (viewing.current === viewKey && !submissionId) open(item.id);
          change(item, updated);
        });
      }}
      onRequeue={(requeued) => {
        change(requeued, { ...requeued, state: 'pending', task: null });
        if (viewing.current === viewKey) {
          close();
          refresh();
        }
      }}
    />
  );
  return (
    <PageCardLayout
      header={
        <PageCardHeader title={t`Forms`} icon={<IconForms size={18} />} />
      }
    >
      <div className={page} ref={measure}>
        <Tabs.Root
          value={tab}
          onValueChange={(value) => {
            if (submissionId) close();
            setTab(value);
          }}
        >
          <Tabs.List aria-label={t`Forms`}>
            <Tabs.Tab value="incoming">{t`Incoming`}</Tabs.Tab>
            <Tabs.Tab value="active">{t`Active forms`}</Tabs.Tab>
            <Tabs.Indicator />
          </Tabs.List>
          {failed && (
            <Notice
              tone="warning"
              action={<Button onClick={refresh}>{t`Try again`}</Button>}
            >{t`Could not load submissions. Check your access and try again.`}</Notice>
          )}
          <Tabs.Panel value="incoming">
            <SubmissionFilters
              filters={filters}
              data={data}
              update={update}
              search={search}
            />
            <div className={split} data-mobile={mobile}>
              <div className={queue} ref={list} aria-busy={loading}>
                {rows.map((row) => (
                  <button
                    key={row.id}
                    data-submission=""
                    aria-pressed={item?.id === row.id}
                    onClick={() => open(row.id)}
                  >
                    <span>
                      <strong>{senderName(row)}</strong>
                      <ReceivedTime value={row.receivedAt} />
                    </span>
                    <span>{row.company || row.email}</span>
                    <span>{row.message || row.eventName}</span>
                    <span>
                      {formName(row)} <SubmissionStatus item={row} />
                    </span>
                  </button>
                ))}
                {loading ? (
                  <div className={empty}>
                    <Skeleton width="85%" height={14} />
                    <Skeleton width="60%" height={12} />
                  </div>
                ) : (
                  data &&
                  !rows.length && (
                    <div className={empty}>{t`No matching submissions.`}</div>
                  )
                )}
                {data?.nextCursor && (
                  <Button disabled={loading || reconciling} onClick={more}>
                    {t({ message: 'Show more', context: 'Website forms' })}
                  </Button>
                )}
              </div>
              {mobile ? (
                panel && (
                  <Sheet label={senderName(item)} onClose={close}>
                    {panel}
                  </Sheet>
                )
              ) : (
                <div
                  className={reading}
                  tabIndex={-1}
                  ref={pane}
                  key={item?.id}
                >
                  {panel}
                </div>
              )}
            </div>
            <footer>{t`For privacy, job applications are only shown under Recruitment → Applications.`}</footer>
          </Tabs.Panel>
          <Tabs.Panel value="active">
            {data && <ActiveForms data={data} changeOwner={changeOwner} />}
          </Tabs.Panel>
        </Tabs.Root>
      </div>
    </PageCardLayout>
  );
};

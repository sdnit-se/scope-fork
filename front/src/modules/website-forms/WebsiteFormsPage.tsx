import { t } from '@lingui/core/macro';
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { type Id } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { IconForms, IconSearch } from 'twenty-ui/icon';
import { Button, Skeleton, Tabs } from 'twenty-ui/primitives';
import { useIsMobile } from 'twenty-ui/utilities';

import { Notice, Sheet } from '@/settings/mail-sorting/MailSortingParts';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { ActiveForms } from './ActiveForms';
import { SubmissionDetailPanel } from './SubmissionDetailPanel';
import {
  formName,
  ReceivedTime,
  senderName,
  SubmissionStatus,
} from './SubmissionParts';
import {
  type Filters,
  useActiveForms,
  useCounts,
  useSubmission,
  useSubmissions,
} from './useSubmissions';
import {
  empty,
  page,
  pills,
  queue,
  reading,
  split,
  toolbar,
} from './websiteFormsStyles';

const ALL: Filters = { view: 'open', form: '', event: '', q: '' };
const PART = 50;

type SubmissionFiltersProps = {
  filters: Filters;
  update: (changes: Partial<Filters>) => void;
  search: RefObject<HTMLInputElement | null>;
};

const SubmissionFilters = ({
  filters,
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

  const counts = useCounts(filters);
  const forms = new Map<Id, string>();
  for (const { id, name } of [...(useActiveForms() ?? []), ...counts.forms])
    forms.set(id, name ?? '');
  const views: [Filters['view'], string][] = [
    ['open', t`To handle`],
    ['all', t`All`],
    ['held', t`Needs review`],
    ['done', t`Done`],
    ['spam', t`Spam`],
  ];
  return (
    <div className={toolbar}>
      <div className={pills}>
        {views.map(([view, label]) =>
          view === 'held' && !counts.held && filters.view !== 'held' ? null : (
            <button
              key={view}
              aria-pressed={view === filters.view}
              onClick={() => update({ view })}
            >
              {label}
              {view === 'open' && counts.open !== undefined && (
                <b>{counts.open}</b>
              )}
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
          aria-pressed={!filters.form}
          onClick={() => update({ form: '', event: '' })}
        >{t`All forms`}</button>
        {Array.from(forms, ([form, name]) => (
          <button
            key={form}
            aria-pressed={filters.form === form}
            onClick={() => update({ form, event: '' })}
          >
            {name}
          </button>
        ))}
      </div>
      {(!!counts.events.length || filters.event) && (
        <select
          aria-label={t`Event`}
          value={filters.event}
          onChange={(event) => update({ event: event.target.value })}
        >
          <option value="">{t`All events`}</option>
          {filters.event &&
            !counts.events.some(({ name }) => name === filters.event) && (
              <option value={filters.event}>{filters.event}</option>
            )}
          {counts.events.map(({ name, count }) => (
            <option key={name} value={name}>
              {name} ({count})
            </option>
          ))}
        </select>
      )}
    </div>
  );
};

/** Listens to the keys of the page, but not while somebody writes or has something open above it. */
const useKeys = (pressed: (key: string, target: HTMLElement) => boolean) => {
  const heard = useEffectEvent((event: KeyboardEvent) => {
    const { target } = event;
    if (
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
    if (pressed(event.key, target)) event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => heard(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);
};

const Incoming = () => {
  const [filters, setFilters] = useState(ALL);
  const [limit, setLimit] = useState(PART);
  const { submissionId } = useParams<{ submissionId: string }>();
  const navigate = useNavigate();
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const mobile = useIsMobile();
  const { answer, sorry, isOld } = useSubmissions(filters, limit);
  const rows = answer?.rows.slice(0, limit) ?? [];
  // Until somebody opens one, the first stands there to be read. It stays when a newer one comes above it or a colleague has finished it, or
  // what is pressed would be done with one that nobody has read.
  const [kept, setKept] = useState<Id>();
  const first = submissionId
    ? undefined
    : (kept ?? (isOld ? undefined : rows[0]?.id));
  if (first !== kept) setKept(first);
  const shown = submissionId ?? (mobile ? undefined : first);
  const opened = useSubmission(shown);
  const item = shown
    ? (rows.find(({ id }) => id === shown) ?? opened)
    : undefined;

  const open = (id: Id) =>
    void navigate(getAppPath(AppPath.FormSubmission, { submissionId: id }));
  const close = () => void navigate(AppPath.Forms, { replace: true });
  const update = (changes: Partial<Filters>) => {
    if (submissionId) close();
    setKept(undefined);
    setLimit(PART);
    setFilters((current) => ({ ...current, ...changes }));
  };

  useKeys((key, target) => {
    const buttons = Array.from(
      list.current?.querySelectorAll<HTMLButtonElement>('[data-submission]') ??
        [],
    );
    const index = buttons.findIndex((button) => button === target);
    if (key === '/') search.current?.focus();
    else if (key === 'j' || key === 'k') {
      const at = index >= 0 ? index : rows.findIndex(({ id }) => id === item?.id);
      const next = Math.max(
        0,
        Math.min(rows.length - 1, at + (key === 'j' ? 1 : -1)),
      );
      buttons[next]?.focus();
      if (!mobile && rows.length) open(rows[next].id);
    } else if (key === 'Enter' && (index >= 0 || target === document.body)) {
      const row = index >= 0 ? rows.at(index) : (item ?? rows.at(0));
      if (row) open(row.id);
      if (!mobile) pane.current?.focus();
    } else return false;
    return true;
  });

  // One that was opened stays open when it has left the list.
  const panel = item && (
    <SubmissionDetailPanel
      key={item.id}
      submission={item}
      onDone={() => submissionId || open(item.id)}
    />
  );
  return (
    <>
      {sorry && (
        <Notice tone="warning">{t`Could not load submissions. Check your access and try again.`}</Notice>
      )}
      <SubmissionFilters filters={filters} update={update} search={search} />
      <div className={split} data-mobile={mobile}>
        <div className={queue} ref={list} aria-busy={!answer}>
          {rows.map((row) => (
            <button
              key={row.id}
              data-submission=""
              data-row={row.id}
              aria-pressed={item?.id === row.id}
              onClick={() => open(row.id)}
            >
              <span>
                <strong>{senderName(row)}</strong>
                <ReceivedTime value={row.received ?? ''} />
              </span>
              <span>{row.company || row.email}</span>
              <span>{row.message || row.event}</span>
              <span>
                {formName(row)} <SubmissionStatus state={row.state} />
              </span>
            </button>
          ))}
          {!answer && !sorry && (
            <div className={empty}>
              <Skeleton width="85%" height={14} />
              <Skeleton width="60%" height={12} />
            </div>
          )}
          {answer && !rows.length && (
            <div className={empty}>{t`No matching submissions.`}</div>
          )}
          {answer && answer.rows.length > limit && (
            <Button onClick={() => setLimit(limit + PART)}>
              {t`Show more`}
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
          <div className={reading} tabIndex={-1} ref={pane} key={item?.id}>
            {panel}
          </div>
        )}
      </div>
      <footer>{t`For privacy, job applications are only shown under Recruitment → Applications.`}</footer>
    </>
  );
};

export const WebsiteFormsPage = () => (
  <PageCardLayout
    header={<PageCardHeader title={t`Forms`} icon={<IconForms size={18} />} />}
  >
    <div className={page}>
      <Tabs.Root defaultValue="incoming">
        <Tabs.List aria-label={t`Forms`}>
          <Tabs.Tab value="incoming">{t`Incoming`}</Tabs.Tab>
          <Tabs.Tab value="active">{t`Active forms`}</Tabs.Tab>
          <Tabs.Indicator />
        </Tabs.List>
        <Tabs.Panel value="incoming">
          <Incoming />
        </Tabs.Panel>
        <Tabs.Panel value="active">
          <ActiveForms />
        </Tabs.Panel>
      </Tabs.Root>
    </div>
  </PageCardLayout>
);

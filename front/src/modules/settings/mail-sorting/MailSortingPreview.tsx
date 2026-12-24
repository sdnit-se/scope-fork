import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
import { doNotTranslate } from 'twenty-shared/i18n';
import {
  Fragment,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { Button, Input } from 'twenty-ui/primitives';
import { Dropdown, ListItemButton } from 'twenty-ui/components';
import {
  IconArchive,
  IconCheck,
  IconCircleCheck,
  IconCircleOff,
  IconExternalLink,
  IconHelpCircle,
  IconInbox,
  IconPencil,
  IconPlus,
  IconPoint,
  IconRefresh,
  IconSearch,
  IconShield,
  IconTag,
  IconX,
} from 'twenty-ui/icon';
import { themeCssVariables as theme } from 'twenty-ui/theme';
import type { Controls, Label, Mail } from './useMailSorting';
import { Confirmation } from './MailSortingConnection';
import { LabelPanel } from './LabelPanel';
import { useDecisions } from './useDecisions';
import { newLabel } from './getExampleReview';
import { gmailLink, heldReason, labelColor, whyLabel } from './mailSortingCopy';
import { LabelBadge, Notice, Sheet, Toast, useWidth } from './MailSortingParts';
import { chips, detail, mailSorting } from './mailSortingStyles';

const labelKey = doNotTranslate('L');
const QUEUE = '/needs';
const outcome = (mail: Mail, labels: Label[]) => {
  if (mail.sorted)
    return t`Already sorted. You can change this message’s label in Gmail.`;
  if (mail.leaves) return t`Leaves the inbox and stays under its labels.`;
  if (!mail.inbox) return t`Already outside the inbox.`;
  if (mail.byHand) return t`Messages you relabel here stay in your inbox.`;
  const held = labels.some(
    (label) => label.leaves && mail.labels.includes(label.key),
  );
  const why =
    heldReason(mail.held, mail.evidence.sender) ??
    t`Another label keeps this message in the inbox.`;
  return (
    <>
      <b>{t`Stays in the inbox.`}</b> {held && why}
    </>
  );
};
const showDetails = (node: HTMLElement | null) =>
  node?.scrollIntoView?.({ block: 'nearest' });
const dot = (key: string) => (
  <IconPoint
    style={{ color: theme.color[labelColor(key)] }}
    fill="currentColor"
  />
);

type MailSortingPreviewProps = {
  controls: Controls;
  /** Invented mail to show how it works, before there is any other. */
  example?: { labels: Label[]; mails: Mail[] };
};
export const MailSortingPreview = ({
  controls,
  example,
}: MailSortingPreviewProps) => {
  const { status, busy, dialog, read, cancelRead, setPreviewBlocked } =
    controls;
  const { preview, reading, trouble } = controls;
  const decisions = useDecisions(
    example ?? {
      labels: status?.labels ?? [],
      mails: preview?.mails ?? [],
    },
    example ? undefined : preview,
    controls,
  );
  const { rows, draft, offer, waiting, error, own, unasked } = decisions;
  const { current: labels, teach, setOffer, check } = decisions;
  const unread = preview?.unread ?? 0;
  const total = preview?.ids.length ?? 0;
  const received = rows.length;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const readAt = example ? undefined : preview?.readAt;
  const minutes = Math.floor((now - (readAt ?? now)) / 60000);
  const age = minutes > 0 ? t`Read ${minutes} min ago` : t`Read just now`;
  const ready = !example && !reading && !!readAt;
  const live = !example && status?.sorts;
  const [width, measure] = useWidth();
  const compact = width <= 720;
  const [filter, setFilter] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string>();
  const [menu, setMenu] = useState<{ mail: Mail; anchor: HTMLElement }>();
  const closeMenu = () => setMenu(undefined);
  const [term, setTerm] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const options = labels.filter(
    (l) => l.on && l.name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  const buttons = () =>
    list.current?.querySelectorAll<HTMLButtonElement>('[data-mail]');
  const folders: Record<string, string> = {
    '': t`Inbox`,
    [QUEUE]: t`Needs a label`,
    '/sorted': t`Already sorted`,
    '/gone': t`Leaves the inbox`,
    '/outside': t`Outside inbox`,
    '/none': t`No label`,
  };
  for (const label of labels) folders[label.key] = label.name;
  const name = (key: string) => folders[key] ?? key;
  const available = (mail: Mail) => mail.inbox && !mail.sorted;
  const unsure = (mail: Mail) =>
    available(mail) && !mail.byHand && mail.outcome === 'undecided';
  const match = (mail: Mail, key: string) => {
    if (key === QUEUE) return unsure(mail);
    if (key === '/sorted') return !!mail.sorted;
    if (key === '/gone') return mail.leaves;
    if (key === '/outside') return !mail.inbox;
    if (key === '/none')
      return mail.inbox && !mail.labels.length && !unsure(mail);
    if (!key) return mail.inbox;
    return mail.inbox && mail.labels.includes(key);
  };
  const count = (key: string) => rows.filter((mail) => match(mail, key)).length;
  const outsideCount = count('/outside');
  useEffect(() => {
    if (filter === '/outside' && !reading && !outsideCount) setFilter('');
  }, [filter, reading, outsideCount]);
  const needle = query.trim().toLowerCase();
  const shown = rows.filter((mail) => {
    if (!match(mail, filter)) return false;
    if (!needle) return true;
    const { from, subject, begins } = mail;
    const text = [from.name, from.address, subject, begins].join(' ');
    return text.toLowerCase().includes(needle);
  });
  const choices = rows.filter(
    (mail) => available(mail) && mail.labels.length > 0,
  );
  const changing = busy || waiting || !!draft;
  const blocked = changing || !!error || !labels.some((label) => label.on);
  useEffect(() => {
    if (example) return;
    setPreviewBlocked(blocked);
    return () => setPreviewBlocked(false);
  }, [blocked, example, setPreviewBlocked]);
  const disclosure = t`A model at Cloudflare reads the sender, the subject, the date and the first line of each mail, and is told what the sender is in the CRM, such as a customer or a candidate. The rest of the mail and its files are never read.`;
  const select = (key: string) => {
    if (!key) setQuery('');
    setFilter(key);
    setOpen(undefined);
    closeMenu();
  };
  const edit = (label = newLabel()) => {
    if (busy) return;
    setOffer(undefined);
    decisions.setDraft(label);
    setQuery('');
    select(label.key);
  };
  const apply = async (label?: Label) => {
    if (!label || !menu || busy) return;
    if (live && menu.mail.labels.includes(label.key)) return;
    const at = shown.findIndex((mail) => mail.id === menu.mail.id);
    closeMenu();
    if (!(await decisions.correct(menu.mail, label))) return;
    requestAnimationFrame(() => {
      const items = buttons();
      (items?.[Math.min(at, items.length - 1)] ?? list.current)?.focus();
    });
  };
  const keydown = useEffectEvent((event: KeyboardEvent) => {
    const { key, target, altKey, metaKey, ctrlKey, defaultPrevented } = event;
    if (dialog || draft || menu || defaultPrevented) return;
    if (altKey || ctrlKey || metaKey || !(target instanceof HTMLElement))
      return;
    if (target === search.current && key === 'Escape') {
      setQuery('');
      search.current?.blur();
      return;
    }
    const ignore =
      'input,textarea,select,[contenteditable=true],[role=menu],[role=dialog]';
    if (target.closest(ignore)) return;
    const row = target.closest('.line');
    if (key === '/') search.current?.focus();
    else if (key === 'Escape') setOpen(undefined);
    else if (key === labelKey.toLowerCase() && row)
      row.querySelector<HTMLButtonElement>('[aria-haspopup]')?.click();
    else if (['j', 'k', 'ArrowDown', 'ArrowUp'].includes(key)) {
      const items = Array.from(buttons() ?? []);
      const at = items.findIndex((item) => row?.contains(item));
      const step = key === 'j' || key === 'ArrowDown' ? 1 : -1;
      items[Math.max(0, Math.min(items.length - 1, at + step))]?.focus();
    } else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keydown(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);
  const rail = (key: string, icon: ReactNode, label?: Label) => {
    const text = name(key);
    const total = count(key);
    return (
      <div className="rail" key={key}>
        <ListItemButton
          active={key === filter}
          startIcon={unasked.includes(key) ? <IconHelpCircle /> : icon}
          description={
            <span key={total} data-hot={(key === QUEUE && total) || undefined}>
              {total}
            </span>
          }
          descriptionPlacement="end"
          onClick={() => select(key)}
        >
          {text}
        </ListItemButton>
        {label && ready && (
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            aria-label={t`Edit ${text}`}
            startIcon={<IconPencil />}
            onClick={() => !busy && edit(label)}
          />
        )}
      </div>
    );
  };
  const chip = (key: string, text: string, color?: boolean) => {
    const total = count(key);
    return (
      <button
        key={key}
        type="button"
        aria-pressed={filter === key}
        data-hot={(key === QUEUE && total) || undefined}
        onClick={() => select(filter === key ? '' : key)}
      >
        {color && <i style={{ background: theme.color[labelColor(key)] }} />}
        {text}
        <b>{total}</b>
      </button>
    );
  };
  const pick = (mail: Mail, label: Label) => {
    if (busy || (live && mail.labels.includes(label.key))) return;
    void decisions.correct(mail, label);
  };
  const [mode, note] = reading
    ? [total ? t`Reading · ${received} of ${total}` : t`Reading your inbox…`]
    : example
      ? [
          t`Example mail`,
          t`Connect Gmail for a read-only preview`,
        ]
      : live
        ? [t`Sorting is on`, t`Label changes apply in Gmail immediately`]
        : [t`Preview`, t`Nothing changed in Gmail`];
  const opened = compact ? rows.find((mail) => mail.id === open) : undefined;
  const offerActions = offer && (
    <>
      {offer.undo && <Button size="sm" onClick={offer.undo}>{t`Undo`}</Button>}
      {offer.sender && (
        <Button
          size="sm"
          onClick={teach}
        >{t`Always for mail from ${offer.sender}`}</Button>
      )}
    </>
  );
  const details = (mail: Mail) => {
    const { address, name: from } = mail.from;
    const editable = (ready || !!example) && available(mail);
    return (
      <article className={detail} ref={compact ? undefined : showDetails}>
        <header>
          <strong>{mail.subject || t`No subject`}</strong>
          <span>
            {address &&
              from &&
              from.toLowerCase() !== address.toLowerCase() && <b>{from} </b>}
            {address || from || t`Unknown sender`}
          </span>
        </header>
        {mail.begins && <p>{mail.begins}</p>}
        <div className="why">
          {mail.labels.map((key) => (
            <p key={key}>
              <LabelBadge name={name(key)} color={labelColor(key)} />
              <span>
                {whyLabel(mail.why, key, mail.evidence.sender)}
              </span>
            </p>
          ))}
          {!mail.labels.length && (
            <p>
              {match(mail, QUEUE)
                ? t`No clear match. Choose a label for this message.`
                : t`No label matched.`}
            </p>
          )}
          <p data-placement="">
            {mail.leaves ? (
              <IconArchive size={14} />
            ) : (
              <IconInbox size={14} />
            )}
            <span>{outcome(mail, labels)}</span>
          </p>
        </div>
        {compact && editable && (
          <section>
            <h5>
              {t`Label`}
              {live && <small>{t`Changes apply in Gmail immediately.`}</small>}
            </h5>
            <div className="choices">
              {labels
                .filter((label) => label.on)
                .map((label) => {
                  const checked = mail.labels.includes(label.key);
                  return (
                    <button
                      key={label.key}
                      type="button"
                      aria-pressed={checked}
                      disabled={busy || (live && checked)}
                      onClick={() => pick(mail, label)}
                    >
                      <LabelBadge
                        name={label.name}
                        color={labelColor(label.key)}
                      />
                    </button>
                  );
                })}
            </div>
          </section>
        )}
        {compact && offer?.mail === mail.id && (
          <div className="offer" role="status">
            <span>{offer.message}</span>
            {offerActions}
          </div>
        )}
        <div className="actions">
          {!compact && editable && (
            <Button
              size="sm"
              startIcon={<IconTag />}
              disabled={busy}
              onClick={(event) => {
                setTerm('');
                setMenu({ mail, anchor: event.currentTarget });
              }}
            >{t`Change label`}</Button>
          )}
          {!example && (
            <Button
              size="sm"
              variant="ghost"
              endIcon={<IconExternalLink />}
              target="_blank"
              rel="noreferrer"
              href={gmailLink(status?.account ?? '', mail.thread)}
            >{t`Open in Gmail`}</Button>
          )}
        </div>
      </article>
    );
  };
  const midnight = new Date();
  const today = midnight.setHours(0, 0, 0, 0);
  const yesterday = midnight.setDate(midnight.getDate() - 1);
  const time = { timeStyle: 'short', hour12: false } as const;
  const date = { month: 'short', day: 'numeric' } as const;
  let day = '';
  return (
    <div className={mailSorting} ref={measure} data-compact={compact}>
      <header className="head">
        <IconShield size={16} />
        <span role="status">
          <b>{mode}</b>
          {note && !compact && <span> · {note}</span>}
          {ready && (
            <>
              <span aria-hidden="true"> · </span>
              <small>{age}</small>
            </>
          )}
          {unread > 0 && (
            <small>
              {unread === 1
                ? t`1 mail could not be read and is not shown.`
                : t`${unread} mails could not be read and are not shown.`}
            </small>
          )}
        </span>
        {reading && !example ? (
          <Button size="sm" onClick={cancelRead}>{t`Cancel`}</Button>
        ) : (
          ready && (
            <Button
              size="sm"
              variant="ghost"
              startIcon={<IconRefresh />}
              disabled={changing}
              onClick={() => void read()}
            >{t`Refresh`}</Button>
          )
        )}
      </header>
      {!example && !reading && trouble && (
        <Notice
          tone="warning"
          action={
            <Button size="sm" onClick={() => void read(preview)}>
              {t`Try again`}
            </Button>
          }
        >
          {t`Could not read the rest of your mail. Nothing changed in Gmail.`}{' '}
          {trouble}
        </Notice>
      )}
      {error && <Notice tone="warning">{error}</Notice>}
      {ready && !draft && unasked.length > 0 && (
        <Notice
          action={
            <Button size="sm" loading={waiting} onClick={() => void check()}>
              {t`Check against inbox`}
            </Button>
          }
        >
          {t`New description not checked yet.`}
        </Notice>
      )}
      {compact && (
        <div className={chips} role="group" aria-label={t`Filter mail`}>
          {chip('', t`Inbox`)}
          {chip(QUEUE, t`Needs a label`)}
          {live && !!count('/sorted') && chip('/sorted', t`Already sorted`)}
          {!!count('/gone') && chip('/gone', t`Leaving`)}
          {labels
            .filter(
              (label) =>
                label.on && (count(label.key) > 0 || filter === label.key),
            )
            .map((label) => chip(label.key, label.name, true))}
          {!!count('/none') && chip('/none', t`No label`)}
          {(!!outsideCount || filter === '/outside') &&
            chip('/outside', t`Outside inbox`)}
        </div>
      )}
      <div className="body">
        {!compact && (
          <nav>
            {rail('', <IconInbox />)}
            {rail(QUEUE, <IconHelpCircle />)}
            {live && rail('/sorted', <IconCheck />)}
            {rail('/gone', <IconArchive />)}
            <section>
              {t`Labels`}
              {ready && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  aria-label={t`New label`}
                  startIcon={<IconPlus />}
                  onClick={() => !busy && edit()}
                />
              )}
            </section>
            {labels.map((label) => rail(label.key, dot(label.key), label))}
            {rail('/none', <IconCircleOff />)}
            {(!!outsideCount || filter === '/outside') &&
              rail('/outside', <IconArchive />)}
            <small>{disclosure}</small>
          </nav>
        )}
        <main>
          <div className="search">
            <IconSearch size={16} />
            <Input
              ref={search}
              variant="plain"
              aria-label={t`Search sender, subject or text`}
              placeholder={t`Search sender, subject or text`}
              value={query}
              onValueChange={(value) => {
                setQuery(value);
                setOpen(undefined);
              }}
            />
            {!compact && (
              <small className="keys">{t`J K move · Enter open · L label · / search`}</small>
            )}
          </div>
          {reading && (
            <div className="progress" aria-hidden="true">
              <i
                style={
                  total ? { width: `${(received / total) * 100}%` } : undefined
                }
              />
            </div>
          )}
          <div
            ref={list}
            className="list"
            tabIndex={-1}
            aria-busy={reading || undefined}
          >
            {shown.map((mail) => {
              const { id, labels: keys, from, leaves } = mail;
              const subject = mail.subject || t`No subject`;
              const editable = (ready || !!example) && available(mail);
              const choose = unsure(mail) && !keys.length;
              const sorted = keys.toSorted((a, b) => +own(b) - +own(a));
              const tag =
                sorted.map(name).join(' · ') ||
                (choose ? t`Choose label` : t`No label`);
              const pills = (
                <>
                  {sorted.slice(0, 2).map((key) => (
                    <LabelBadge
                      key={key}
                      name={name(key)}
                      color={labelColor(key)}
                    />
                  ))}
                  {sorted.length > 2 && <small>+{sorted.length - 2}</small>}
                  {choose && (
                    <span className="ask" aria-disabled={!editable}>
                      <IconTag size={12} />
                      {t`Choose label`}
                    </span>
                  )}
                  {!sorted.length && !choose && (
                    <span className="none">{t`No label`}</span>
                  )}
                </>
              );
              const stamp = Date.parse(mail.at);
              let group = stamp >= yesterday ? t`Yesterday` : t`Earlier`;
              if (stamp >= today) group = t`Today`;
              const format = stamp >= today ? time : date;
              const heading = group !== day;
              day = group;
              const selected = open === id;
              return (
                <Fragment key={id}>
                  {heading && <h4>{day}</h4>}
                  <div
                    className="line"
                    data-quiet={leaves || !mail.inbox}
                    data-open={selected}
                  >
                    <button
                      type="button"
                      className="open"
                      data-mail=""
                      aria-expanded={selected}
                      title={t`Open message · Enter`}
                      onClick={() => setOpen(selected ? undefined : id)}
                    >
                      <span className="from">
                        {from.name || from.address || t`Unknown sender`}
                      </span>
                      <span className="subject">
                        {subject} {mail.begins && <em>– {mail.begins}</em>}
                      </span>
                    </button>
                    {compact ? (
                      <span className="pick">
                        {pills}
                        {leaves && (
                          <span className="out">{t`Leaves inbox`}</span>
                        )}
                        {mail.sorted && (
                          <span className="out">
                            <IconCheck size={12} />
                            {t`Sorted`}
                          </span>
                        )}
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="pick"
                          disabled={!editable || busy}
                          aria-haspopup={editable ? 'dialog' : undefined}
                          aria-label={
                            editable ? t`Change label for ${subject}` : tag
                          }
                          aria-description={editable ? tag : undefined}
                          title={
                            editable ? tag + ' · ' + t`Change label · L` : tag
                          }
                          aria-keyshortcuts={editable ? labelKey : undefined}
                          onClick={(event) => {
                            if (busy) return;
                            setTerm('');
                            setMenu({ mail, anchor: event.currentTarget });
                          }}
                        >
                          {pills}
                        </button>
                        <span className="marks">
                          {leaves && (
                            <IconArchive size={14} aria-label={name('/gone')} />
                          )}
                          {mail.sorted && (
                            <IconCheck size={14} aria-label={name('/sorted')} />
                          )}
                        </span>
                      </>
                    )}
                    <time>
                      {Number.isFinite(stamp) && i18n.date(stamp, format)}
                    </time>
                  </div>
                  {selected && !compact && details(mail)}
                </Fragment>
              );
            })}
            {reading &&
              Array.from({ length: received ? 2 : 8 }, (_, index) => (
                <div key={index} className="ghost" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
              ))}
            {!shown.length &&
              !reading &&
              (ready && !unread && filter === QUEUE && !count(QUEUE) ? (
                <div className="done">
                  <IconCircleCheck size={24} />
                  <strong>{t`All caught up`}</strong>
                  <span>{t`Every message in this preview has a label.`}</span>
                  <Button size="sm" onClick={() => select('')}>
                    {t`Back to Inbox`}
                  </Button>
                </div>
              ) : (
                <p role="status">
                  {waiting ? t`Checking…` : t`No matching messages.`}
                </p>
              ))}
            {compact && <p className="disclosure">{disclosure}</p>}
          </div>
        </main>
      </div>
      {opened !== undefined && (
        <Sheet
          label={opened.subject || t`No subject`}
          onClose={() => setOpen(undefined)}
        >
          {details(opened)}
        </Sheet>
      )}
      {menu && (
        <Dropdown.Root type="picker" open onOpenChange={closeMenu}>
          <Dropdown.Content
            anchor={menu.anchor}
            align="end"
            width={252}
            aria-label={t`Change label`}
            finalFocus={() => menu.anchor}
            onKeyDown={(event) => {
              const { key, ctrlKey, altKey, metaKey } = event;
              if (term || ctrlKey || altKey || metaKey) return;
              if (!/^[1-9]$/.test(key)) return;
              event.preventDefault();
              void apply(options[Number(key) - 1]);
            }}
          >
            <Dropdown.Search
              value={term}
              onValueChange={setTerm}
              aria-label={t`Find a label`}
              placeholder={t`Find a label`}
            />
            {options.map((label, index) => {
              const checked = menu.mail.labels.includes(label.key);
              const key = !term && index < 9 ? String(index + 1) : undefined;
              return (
                <Dropdown.OptionItem
                  key={label.key}
                  startIcon={dot(label.key)}
                  selected={checked}
                  shortcut={key ? [key] : undefined}
                  aria-keyshortcuts={key}
                  disabled={busy || (live && checked)}
                  onSelect={() => void apply(label)}
                >
                  {label.name}
                </Dropdown.OptionItem>
              );
            })}
            {!options.length && (
              <Dropdown.Empty>{t`No matching labels.`}</Dropdown.Empty>
            )}
            {!example && !term && (
              <Dropdown.ActionItem
                startIcon={<IconPlus />}
                disabled={busy}
                onClick={() => edit()}
              >{t`New label`}</Dropdown.ActionItem>
            )}
          </Dropdown.Content>
        </Dropdown.Root>
      )}
      {offer && opened === undefined && (
        <Toast key={offer.message} onDone={() => setOffer(undefined)}>
          <span>{offer.message}</span>
          {offerActions}
          <Button
            size="sm"
            variant="ghost"
            aria-label={t`Close`}
            startIcon={<IconX />}
            onClick={() => setOffer(undefined)}
          />
        </Toast>
      )}
      {draft && (
        <LabelPanel
          label={draft}
          decisions={decisions}
          hits={count(draft.key)}
          close={(save, remove) => {
            if (remove || (!save && !decisions.existing)) select('');
            decisions.close(save, remove);
          }}
        />
      )}
      {dialog === 'start' && !blocked && !example && (
        <Confirmation
          controls={controls}
          choices={unasked.length ? [] : choices}
        />
      )}
    </div>
  );
};

export const PreviewTab = ({ controls }: { controls: Controls }) => {
  const { preview, reading, trouble, read, busy } = controls;

  if (preview) return <MailSortingPreview controls={controls} />;
  if (reading)
    return (
      <div className={mailSorting} aria-busy="true">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="ghost" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        ))}
      </div>
    );

  return (
    <Notice
      tone={trouble ? 'warning' : 'neutral'}
      action={
        <Button size="sm" disabled={busy} onClick={() => void read()}>
          {trouble ? t`Try again` : t`Refresh`}
        </Button>
      }
    >
      {trouble ||
        t`This preview is out of date. Refresh to read your inbox again.`}
    </Notice>
  );
};

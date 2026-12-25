import { i18n } from '@lingui/core';
import { plural, t } from '@lingui/core/macro';
import { Fragment, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button, Input } from 'twenty-ui/primitives';
import { Dropdown, TintedIconTile } from 'twenty-ui/components';
import {
  IconAdjustments,
  IconArchive,
  IconArrowBackUp,
  IconCheck,
  IconClock,
  IconExternalLink,
  IconEye,
  IconHelpCircle,
  IconInbox,
  IconPlayerPlay,
  IconPoint,
  IconRefresh,
  IconSearch,
  IconShield,
  IconTag,
} from 'twenty-ui/icon';
import { themeCssVariables as theme, type ThemeColor } from 'twenty-ui/theme';
import {
  clock,
  fromRule,
  gmailLink,
  heldReason,
  labelColor,
  ruleText,
  senderAddress,
  senderKey,
  senderName,
  whyLabel,
  withRule,
} from './mailSortingCopy';
import { LabelBadge, Notice, Sheet, useWidth } from './MailSortingParts';
import { activity, chips, detail, emptyCard } from './mailSortingStyles';
import type { Controls, Entry, Label } from './useMailSorting';

const REVIEW = '/review';
const ARCHIVED = '/archived';

type EntryDetailProps = {
  entry: Entry;
  controls: Controls;
  labels: Label[];
  colorOf: (entry: Entry, index: number) => ThemeColor;
};
const EntryDetail = ({
  entry,
  controls,
  labels,
  colorOf,
}: EntryDetailProps) => {
  const { status, busy, running, save, settle, undo, setToast } = controls;
  const [term, setTerm] = useState('');
  const { id, why, keys, left, state, thread } = entry;
  const pending = state === 'unsure';
  const address = senderAddress(entry.sender);
  const sender = address && fromRule(senderKey(address));
  const keyOf = (index: number) => keys[index] ?? '';
  const options = labels.filter(
    (label) =>
      label.on && label.name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  const teach = async (label: Label) => {
    if (!sender) return;
    const contains = sender;
    const next = withRule(labels, label.key, { field: 'from', contains });
    if (next.every((item, index) => item === labels[index])) {
      setToast(t`Already set: mail from ${contains} gets ${label.name}.`);
      return;
    }
    if (await save(next))
      setToast(t`New mail from ${contains} gets ${label.name}`);
  };
  const source =
    entry.source === 'incoming'
      ? t`New mail`
      : entry.source === 'correction'
        ? t`Your choice`
        : t`Existing mail`;
  const stamp = i18n.date(new Date(entry.at), {
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: false,
  });
  const held = labels.some(
    (label) => label.leaves && keys.includes(label.key),
  );
  const badges = entry.labels.map((name, index) => (
    <LabelBadge key={name} name={name} color={colorOf(entry, index)} />
  ));
  return (
    <div className={detail}>
      <header>
        <strong>{entry.subject || t`No subject`}</strong>
        <span>{entry.sender || t`Unknown sender`}</span>
        <small>
          {stamp} · {source} · {left ? t`Archived` : t`Stays in inbox`}
        </small>
      </header>
      {why ? (
        <div className="why">
          {badges.map((badge, index) => (
            <p key={badge.key}>
              {badge}
              <span>{whyLabel(why, keyOf(index), entry.known)}</span>
            </p>
          ))}
          <p data-placement="">
            {left ? <IconArchive size={14} /> : <IconInbox size={14} />}
            <span>
              {left
                ? t`Left the inbox and stays under its labels.`
                : t`Stayed in the inbox.`}{' '}
              {!left && held && heldReason(entry.held, entry.known)}
            </span>
          </p>
        </div>
      ) : (
        <div className="badges">{badges}</div>
      )}
      {state === 'undone' && <p>{t`Scope undid this change in Gmail.`}</p>}
      {state === 'kept' && (
        <p>{t`Scope left this message as it was in Gmail.`}</p>
      )}
      {pending && (
        <p>{t`Scope couldn’t confirm this change. Check Gmail first. Undo applies only if the message still matches this change.`}</p>
      )}
      <div className="actions">
        {entry.undoable && (
          <Button
            size="sm"
            startIcon={<IconArrowBackUp />}
            loading={running === 'undoEntry'}
            disabled={busy}
            onClick={() => void undo(id)}
          >{t`Undo`}</Button>
        )}
        {pending && (
          <>
            <Button
              size="sm"
              disabled={busy}
              onClick={() => void settle(id, false)}
            >{t`Leave as is`}</Button>
            <Button
              size="sm"
              disabled={busy}
              onClick={() => void settle(id, true)}
            >{t`Undo this change`}</Button>
          </>
        )}
        {!pending && sender && (
          <Dropdown.Root type="picker">
            <Dropdown.Trigger
              render={
                <Button size="sm" startIcon={<IconTag />} disabled={busy} />
              }
            >
              {t`Always label sender…`}
            </Dropdown.Trigger>
            <Dropdown.Content
              align="start"
              width={260}
              aria-label={t`Always label mail from ${sender}`}
            >
              <Dropdown.Header>
                <Dropdown.Title>
                  {ruleText({ field: 'from', contains: sender })}
                </Dropdown.Title>
              </Dropdown.Header>
              <Dropdown.Search
                value={term}
                onValueChange={setTerm}
                aria-label={t`Find a label`}
                placeholder={t`Find a label`}
              />
              {options.map((label) => (
                <Dropdown.OptionItem
                  key={label.key}
                  startIcon={
                    <IconPoint
                      fill="currentColor"
                      style={{ color: theme.color[labelColor(label.key)] }}
                    />
                  }
                  onSelect={() => void teach(label)}
                >
                  {label.name}
                </Dropdown.OptionItem>
              ))}
              {!options.length && (
                <Dropdown.Empty>{t`No matching labels.`}</Dropdown.Empty>
              )}
            </Dropdown.Content>
          </Dropdown.Root>
        )}
        {thread && status?.account && (
          <Button
            size="sm"
            variant="ghost"
            endIcon={<IconExternalLink />}
            target="_blank"
            rel="noreferrer"
            href={gmailLink(status.account, thread)}
          >
            {t`Open in Gmail`}
          </Button>
        )}
      </div>
    </div>
  );
};

export const MailSortingActivity = ({ controls }: { controls: Controls }) => {
  const { status, busy, running, checkNow, setDialog, showTab } = controls;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState<string>();
  const [width, measure] = useWidth();
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const keydown = useEffectEvent((event: KeyboardEvent) => {
    const { key, target, altKey, ctrlKey, metaKey, defaultPrevented } = event;
    if (defaultPrevented || altKey || ctrlKey || metaKey) return;
    if (!(target instanceof HTMLElement) || controls.dialog) return;
    if (target === search.current) {
      if (key !== 'Escape') return;
      setQuery('');
      target.blur();
    } else if (
      target.closest(
        'input,textarea,select,[contenteditable=true],[role=menu],[role=dialog],[role=listbox]',
      )
    )
      return;
    else if (key === '/') search.current?.focus();
    else if (key === 'Escape' && open) setOpen(undefined);
    else if (['j', 'k', 'ArrowDown', 'ArrowUp'].includes(key)) {
      const items = Array.from(
        list.current?.querySelectorAll<HTMLElement>('[data-entry]') ?? [],
      );
      const at = items.indexOf(target);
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
  if (!status?.account) return null;
  const { entries, more, labels, sorts, undoable } = status;
  const colorOf = (entry: Entry, index: number) =>
    labelColor(entry.keys[index]);
  const tones = new Map<string, ThemeColor>();
  for (const entry of entries)
    entry.labels.forEach((name, index) => {
      if (!tones.has(name)) tones.set(name, colorOf(entry, index));
    });
  const pending = entries.filter((entry) => entry.state === 'unsure').length;
  const archived = entries.filter((entry) => entry.left).length;
  const term = query.trim().toLowerCase();
  const rows = entries.filter(
    (entry) =>
      (!filter ||
        (filter === REVIEW
          ? entry.state === 'unsure'
          : filter === ARCHIVED
            ? entry.left
            : entry.labels.includes(filter))) &&
      [entry.sender, entry.subject, ...entry.labels].some((value) =>
        value.toLowerCase().includes(term),
      ),
  );
  const compact = width <= 660;
  const shown = entries.find((entry) => entry.id === open);
  const placeholder = t`Search sender, subject, or label`;
  const chip = (key: string, text: string, count = 0, color?: ThemeColor) => (
    <button
      key={key}
      type="button"
      aria-pressed={filter === key}
      data-hot={key === REVIEW || undefined}
      onClick={() => {
        setFilter(filter === key ? '' : key);
        setOpen(undefined);
      }}
    >
      {color && <i style={{ background: theme.color[color] }} />}
      {text}
      {count > 0 && <b>{count}</b>}
    </button>
  );
  const midnight = new Date();
  const today = midnight.setHours(0, 0, 0, 0);
  const yesterday = midnight.setDate(midnight.getDate() - 1);
  let day = '';
  if (!entries.length)
    return (
      <div className={activity} ref={measure}>
        {sorts ? (
          <section className={emptyCard} data-center="">
            <TintedIconTile icon={<IconInbox />} color="green" />
            <h3>{t`Watching for new mail`}</h3>
            <p>{t`Sorted messages appear here with why they were labelled and a one-click undo.`}</p>
            <div className="actions">
              <Button
                startIcon={<IconRefresh />}
                loading={running === 'checkNow'}
                disabled={busy}
                onClick={() => void checkNow()}
              >{t`Check now`}</Button>
              <Button variant="ghost" onClick={() => showTab('preview')}>
                {t`Preview inbox`}
              </Button>
            </div>
          </section>
        ) : (
          <section className={emptyCard}>
            <h3>
              {status.changes
                ? t`Sorting is paused`
                : t`Let Scope sort your new mail`}
            </h3>
            <ul>
              <li>
                <TintedIconTile icon={<IconClock />} color="green" />
                <div>
                  <b>{t`Every 5 minutes, on new mail`}</b>
                  <small>{t`Keeps running when Scope is closed.`}</small>
                </div>
              </li>
              <li>
                <TintedIconTile icon={<IconTag />} color="blue" />
                <div>
                  <b>{t`Labels only by default`}</b>
                  <small>{t`Mail leaves the inbox only for labels you choose.`}</small>
                </div>
              </li>
              <li>
                <TintedIconTile icon={<IconShield />} color="purple" />
                <div>
                  <b>{t`Real conversations stay put`}</b>
                  <small>{t`CRM contacts and replies stay in your inbox, and any message can be undone.`}</small>
                </div>
              </li>
            </ul>
            <div className="actions">
              <Button
                variant="solid"
                color="accent"
                startIcon={<IconPlayerPlay />}
                disabled={busy}
                onClick={() => setDialog('start')}
              >{t`Turn on sorting`}</Button>
              <Button
                startIcon={<IconEye />}
                onClick={() => showTab('preview')}
              >{t`Preview inbox`}</Button>
              <Button
                variant="ghost"
                startIcon={<IconAdjustments />}
                onClick={() => showTab('labels')}
              >{t`Customize labels`}</Button>
            </div>
          </section>
        )}
      </div>
    );
  return (
    <div className={activity} ref={measure}>
      {!!pending && (
        <Notice
          tone="warning"
          action={
            <Button size="sm" onClick={() => setFilter(REVIEW)}>
              {t`Review`} ({pending})
            </Button>
          }
        >
          {plural(pending, {
            one: 'Scope couldn’t confirm # change in Gmail.',
            other: 'Scope couldn’t confirm # changes in Gmail.',
          })}
        </Notice>
      )}
      <div className="toolbar">
        <label>
          <IconSearch size={16} />
          <Input
            ref={search}
            type="search"
            variant="plain"
            aria-label={placeholder}
            placeholder={placeholder}
            value={query}
            onValueChange={setQuery}
          />
          {!query && <kbd aria-hidden="true">/</kbd>}
        </label>
        {undoable > 0 && (
          <Button
            size="sm"
            variant="ghost"
            data-wide=""
            startIcon={<IconArrowBackUp />}
            disabled={busy}
            onClick={() => setDialog('undo')}
          >
            {t`Undo all`} ({undoable})
          </Button>
        )}
      </div>
      <div className={chips} role="group" aria-label={t`Filter activity`}>
        {chip('', t`All`)}
        {!!pending && chip(REVIEW, t`Needs review`, pending)}
        {chip(ARCHIVED, t`Archived`, archived)}
        {[...tones].map(([name, color]) =>
          chip(
            name,
            name,
            entries.filter((entry) => entry.labels.includes(name)).length,
            color,
          ),
        )}
      </div>
      <div className="list" ref={list}>
        {rows.map((entry) => {
          const { id, at, subject, labels: names, state } = entry;
          const stamp = new Date(at);
          const group =
            stamp.getTime() >= today
              ? t`Today`
              : stamp.getTime() >= yesterday
                ? t`Yesterday`
                : i18n.date(stamp, { dateStyle: 'medium' });
          const heading = day !== group;
          day = group;
          const expanded = open === id;
          const [place, Icon, text] = ['meant', 'going', 'undoing'].includes(
            state,
          )
            ? ['inbox', IconRefresh, t`Working…`]
            : state === 'unsure'
              ? ['review', IconHelpCircle, t`Review`]
              : state === 'undone'
                ? ['undone', IconArrowBackUp, t`Undone`]
                : state === 'kept'
                  ? ['kept', IconCheck, t`Left as is`]
                  : entry.left
                  ? ['archived', IconArchive, t`Archived`]
                  : ['inbox', IconInbox, t`Inbox`];
          return (
            <Fragment key={id}>
              {heading && <h4>{group}</h4>}
              <button
                type="button"
                data-entry=""
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? undefined : id)}
              >
                <b>{senderName(entry.sender) || t`Unknown sender`}</b>
                <span>{subject || t`No subject`}</span>
                <span className="tags">
                  {names.slice(0, 2).map((name, index) => (
                    <LabelBadge
                      key={name}
                      name={name}
                      color={colorOf(entry, index)}
                    />
                  ))}
                  {names.length > 2 && <small>+{names.length - 2}</small>}
                </span>
                <span className="place" data-place={place}>
                  <Icon size={14} />
                  {text}
                </span>
                <time dateTime={at}>{clock(at)}</time>
              </button>
              {expanded && !compact && (
                <div className="inline">
                  <EntryDetail
                    entry={entry}
                    controls={controls}
                    labels={labels}
                    colorOf={colorOf}
                  />
                </div>
              )}
            </Fragment>
          );
        })}
        {!rows.length && (
          <p className="none">
            {more
              ? t`No matches in the latest loaded messages.`
              : t`No matching messages.`}
          </p>
        )}
        {more && (
          <div className="more">
            <Button
              onClick={controls.older}
            >{t`Load earlier activity`}</Button>
          </div>
        )}
      </div>
      {shown && compact && (
        <Sheet
          label={shown.subject || t`No subject`}
          onClose={() => setOpen(undefined)}
        >
          <EntryDetail
            entry={shown}
            controls={controls}
            labels={labels}
            colorOf={colorOf}
          />
        </Sheet>
      )}
    </div>
  );
};

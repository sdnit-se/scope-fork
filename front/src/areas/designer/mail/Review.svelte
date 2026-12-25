<script lang="ts">
  import { onDestroy } from 'svelte';

  import { localDay, localInstant, monthText, sendDay, sendTime, slotOf } from '../lib/format.ts';
  import { MAIL } from '../lib/route.ts';
  import { LOCALE, t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import Icon from '../ui/Icon.svelte';
  import type { IconName } from '../ui/icons.ts';
  import { initial } from '../ui/initial.ts';
  import MenuButton from '../ui/MenuButton.svelte';
  import Notice from '../ui/Notice.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import Skeleton from '../ui/Skeleton.svelte';
  import { letter } from './MailPreview.svelte';
  import { boxes, contacts, held } from './Recipients.svelte';
  import { type Ground, type Looked, type Outcome, type Reason, type Sent, type State, drawn, look, move, reasonsIn, send as sendTo, senderChoice, sentCopy, stop, stopsIn, watchSent } from './store.ts';

  let { id, saved, name, brand, onrecipients, oncopy }: { id: string; saved: boolean; name: string; brand: string; onrecipients: () => void; oncopy: () => void } = $props();

  const TIMES = Array.from({ length: 23 }, (_, at) => `${String(7 + Math.floor(at / 2)).padStart(2, '0')}:${at % 2 === 0 ? '00' : '30'}`);

  const opens = (day: string): string[] => TIMES.filter((time) => localInstant(day, time).getTime() > Date.now() + 300_000);

  const DAYS = [...new Set(Array.from({ length: 14 }, (_, ahead) => localDay(new Date(Date.now() + ahead * 86_400_000))))].filter((day) => opens(day).length > 0);

  const due = (at: Date): string => `${sendDay(at)} ${sendTime(at)}`;

  /** The mailing of this mail, or `null` when it has none and can be sent. */
  let send = $state.raw<Sent | null>();

  let found = $state.raw<Outcome<Looked>>();

  /** The mail as the first who gets it, or got it, sees it. */
  let copy = $state.raw<{ name: string; email: string; subject: string; html: string }>();

  let form = $state<{ from: string; when: 'now' | 'later'; day: string; hour: string }>({ from: '', when: 'now', day: DAYS.find((each) => each !== localDay(new Date())) ?? '', hour: '09:00' });

  let now = $state.raw<{ open?: 'asking' | 'moving'; busy?: boolean; tone?: 'danger' | 'success'; said?: string }>({});

  async function count() {
    found = await look(id);
  }

  // The month in which it goes may stand in it, so another day can give another email.
  $effect(() => {
    if (!found?.ok || send) return;

    const { first } = found.body;
    let old = false;

    void drawn('email', id, { ...first?.values, month }).then((seen) => {
      if (seen.ok && !old) copy = { name: first?.name ?? '', email: first?.email ?? '', subject: seen.body.subject, html: seen.body.html };
    });

    return () => (old = true);
  });

  onDestroy(
    watchSent(initial(() => id), (answer) => {
      if (!answer.ok) return void (now = { ...now, busy: false, tone: 'danger', said: answer.message });

      const last = answer.body;
      const before = send;

      send = last && !(last.state === 'stopped' && last.gone === 0) ? last : null;

      if (send && send.id !== before?.id) now = {};

      if (send && (send.id !== before?.id || send.goes_at !== before?.goes_at)) {
        void sentCopy(send.id).then((shown) => {
          if (shown.ok) copy = { name: shown.body.name ?? '', email: shown.body.email, subject: shown.body.subject, html: shown.body.html };
        });
      }

      if (!send && before !== null) {
        if (before) now = { tone: 'success', said: t('The send is stopped. Nobody got the email, and it is a draft again.') };

        void count();
      }
    }),
  );

  const who = $derived(found?.ok ? found.body : undefined);

  /** Only addresses for tests get it, while mail to many is not on for customers. */
  const tests = $derived(typeof who?.only_tests === 'number' ? who.gets : undefined);

  const ground = $derived((who?.ground ?? undefined) as Ground | undefined);

  const gets = $derived(who?.gets);

  const people = (count: number): string => (tests === undefined || send ? t('{count} people', { count }) : t('{count} test addresses', { count }));

  const senders = $derived((who?.senders ?? []).map(senderChoice));

  const from = $derived(senders.find((each) => each.value === form.from) ?? senders[0]);

  const times = $derived(opens(form.day));

  const hour = $derived(times.includes(form.hour) ? form.hour : (times[0] ?? form.hour));

  const picked = $derived(localInstant(form.day, hour));

  const at = $derived(form.when === 'later' ? picked : undefined);

  const month = $derived(monthText(at ?? new Date()));

  const sender = $derived(send ? senderChoice({ name: send.sender_name ?? '', address: send.sender ?? '' }).label : (from?.label ?? ''));

  const subject = $derived((send?.subject ?? copy?.subject) || t('No subject yet'));

  const label = $derived(
    at && ground === 'business' ? t('Schedule to business contacts')
    : at ? t('Schedule the newsletter')
    : tests !== undefined ? t('Send to {who}', { who: people(tests) })
    : ground === 'business' ? t('Send to {count} business contacts', { count: gets ?? 0 })
    : t('Send the newsletter to {who}', { who: people(gets ?? 0) }),
  );

  const why = $derived.by((): [Reason | 'only_tests', number][] => {
    if (!who || !ground) return [];

    const reasons = reasonsIn(who.people, ground).map(([reason, each]): [Reason, number] => [reason, each.length]);
    const back = who.people.length - who.gets - reasons.reduce((sum, [, count]) => sum + count, 0);

    return [...(back > 0 ? [['only_tests', back] as const] : []), ...reasons].map(([reason, count]): [Reason | 'only_tests', number] => [reason, count]).sort(([, one], [, other]) => other - one);
  });

  const left = $derived(why.reduce((sum, [, count]) => sum + count, 0));

  const hinder = $derived.by(() => {
    if (!saved) return t('The email is not saved yet. Try again when it says Saved.');

    if (!who) return found && !found.ok ? found.message : undefined;

    const stops = stopsIn(who).find((each) => each !== 'only_tests');

    return (
      !who.list ? t('Choose a list first.')
      : who.refused ? t('Choose another list.')
      : !ground ? t('Choose what kind of mailing it is.')
      : stops ? t(`stop.${stops}`)
      : who.people.length === 0 ? t('The list is empty.')
      : who.only_tests === 0 ? t('Sending to customers is not switched on yet, so only test addresses can get the email, and there are none in this list. The person responsible for the CRM switches it on in Sending and automation.')
      : !who.gets ? t('Nobody in the list can get the email.')
      : undefined
    );
  });

  const says = $derived.by(() => {
    // One that never went is from another program, and no mail here has it.
    if (!send?.state || send.state === 'never') return undefined;

    const [to, reached, list] = [people(send.people ?? 0), people(send.gone ?? 0), send.list_name ?? ''];

    const all: Record<Exclude<State, 'draft'>, { icon: IconName; title: string; lead: string; note: string }> = {
      scheduled: { icon: 'clock', title: t('The email goes {when}', { when: due(new Date(send.goes_at ?? '')) }), lead: t('To about {who} in {list}, from {sender}. Consent is checked again then, so it can be a few fewer.', { who: to, list, sender }), note: t('The email is locked while it waits. If you stop the send it becomes a draft again, and you can change it.') },
      going: { icon: 'send', title: t('The email is on its way'), lead: t('It goes to {who} in {list}. It usually takes a few minutes.', { who: to, list }), note: t('Those who have already got the email are not affected.') },
      sent: { icon: 'circle-check', title: t('The email is sent'), lead: t('{who} in {list} got it.', { who: reached, list }), note: '' },
      stopped: { icon: 'x', title: t('The send was stopped'), lead: t('{who} got the email before it was stopped.', { who: reached }), note: '' },
    };

    return all[send.state];
  });

  async function press() {
    if (!at && now.open !== 'asking') return void (now = { open: 'asking' });

    if (!who?.seen || !from) return;

    now = { busy: true };

    const sent = await sendTo(id, from.value, who.seen, at?.toISOString());

    // When it went, the mailing shows by itself.
    if (sent.ok) return;

    [now, found] = [{ tone: 'danger', said: sent.message }, undefined];
    void count();
  }

  /** Begins with the time that it is planned for. Whoever changes only the hour would else move it to another day too. */
  function choose(planned: string | null | undefined) {
    const slot = planned ? slotOf(new Date(planned)) : undefined;

    if (slot && DAYS.includes(slot.day)) form = { ...form, ...slot };

    now = { open: 'moving' };
  }

  async function change(mailing: string, to?: Date) {
    now = { busy: true };

    const done = to ? await move(mailing, to.toISOString()) : await stop(mailing);

    if (!now.said) now = done.ok ? {} : { tone: 'danger', said: done.message };
  }
</script>

{#snippet pick()}
  <div class="button-row">
    <MenuButton label={t('Day')} icon="calendar-event" options={DAYS.map((each) => ({ value: each, label: sendDay(localInstant(each, '12:00'), true) }))} value={form.day} onchange={(next) => (form.day = next)} />
    <MenuButton label={t('Time')} icon="clock" options={times.map((each) => ({ value: each, label: sendTime(localInstant(form.day, each)) }))} value={hour} onchange={(next) => (form.hour = next)} />
  </div>
{/snippet}

<div class="review">
  <section class="stage scroll-pane" aria-label={t('The email as the recipient gets it')}>
    {#if send && send.state !== 'scheduled'}
      <section class="outcome" aria-label={t('How it went')}>
        <h2>{t('How it went')}</h2>
        {@render boxes([
          { value: send.delivered ?? 0, label: t('result.delivered'), under: t('of {count} that were sent', { count: send.gone ?? 0 }) },
          { value: send.bounced ?? 0, label: t('result.bounced'), under: t('The address no longer works') },
          { value: send.complained ?? 0, label: t('result.complained'), under: t('They get no more mailings') },
          { value: send.left ?? 0, label: t('result.unsubscribed'), under: t('They get no more mailings') },
        ])}
        <p class="lead-line">
          <Icon name="info-circle" size="sm" />
          {t('The numbers grow for two weeks, while people read and reply.')}
        </p>
      </section>
    {/if}
    {#if copy?.name}<p class="lead-line">{t('This is how {name}, the first in the list, gets the email. Everyone gets their own name and their own link to unsubscribe.', { name: copy.name })}</p>{/if}
    <div class="framed-picture">{@render letter(sender, subject, '', copy?.email ?? '', copy?.html ?? '', t('The email as the recipient gets it'))}</div>
  </section>
  <aside class="side scroll-pane">
    {#if now.said}<Notice tone={now.tone ?? 'danger'} icon={now.tone === 'success' ? 'check' : 'alert-triangle'}>{now.said}</Notice>{/if}
    {#if send && says}
      {const { id: mailing, state: status } = $derived(send)}
      <span class="mark {status}"><Icon name={says.icon} /></span>
      <h2>{says.title}</h2>
      <p class="lead-line">{says.lead}</p>
      {#if status === 'going'}
        <progress max={send.people} value={send.gone}></progress>
        <p class="hint">{t('{gone} of {count} have gone', { gone: (send.gone ?? 0).toLocaleString(LOCALE), count: send.people ?? 0 })}</p>
      {/if}
      {#if now.open === 'moving'}
        {@render pick()}
        <div class="button-row">
          <Button variant="primary" disabled={now.busy === true} onclick={() => void change(mailing, picked)}>{t('Move to {when}', { when: due(picked) })}</Button>
          <Button onclick={() => (now = {})}>{t('Cancel')}</Button>
        </div>
      {:else if status === 'scheduled' || status === 'going'}
        <div class="button-row">
          {#if status === 'scheduled'}<Button icon="calendar-event" onclick={() => choose(send?.goes_at)}>{t('Change the time')}</Button>{/if}
          <Button icon="x" disabled={now.busy === true} onclick={() => void change(mailing)}>{status === 'going' ? t('Stop the rest') : t('Stop the send')}</Button>
        </div>
      {/if}
      <p class="hint">{says.note} {status === 'scheduled' ? '' : t('The email is locked now. Make a copy to send it again.')}</p>
      <div class="button-row">
        <Button variant="primary" href={MAIL.home}>{t('Done')}</Button>
        {#if status !== 'scheduled'}<Button icon="copy" onclick={oncopy}>{t('Make a copy')}</Button>{/if}
      </div>
    {:else if send === null && found}
      <h2>{t('Review and send')}</h2>
      <dl>
        {#if from}
          <div class="prop">
            <dt class="prop-label">{t('From')}</dt>
            <dd class="prop-control">{#if senders.length > 1}<MenuButton label={t('From')} options={senders} value={from.value} onchange={(next) => (form.from = next)} />{:else}<span class="one-line">{sender}</span>{/if}</dd>
          </div>
        {/if}
        <div class="prop"><dt class="prop-label">{t('Subject')}</dt><dd class="prop-control"><span class="one-line">{subject}</span></dd></div>
        <div class="prop"><dt class="prop-label">{t('To')}</dt><dd class="prop-control"><span class="one-line">{#if gets !== undefined}<b>{t('{count} people', { count: gets })}</b>{/if}</span></dd></div>
        <div class="prop">
          <dt class="prop-label">{t('List')}</dt>
          <dd class="prop-control"><span class="one-line">{who?.name ?? ''}</span><button type="button" class="text-button" onclick={onrecipients}>{t('Change')}</button></dd>
        </div>
        <div class="prop">
          <dt class="prop-label">{t('Kind')}</dt>
          <dd class="prop-control"><span class="one-line">{#if ground}<b>{t(`kind.${ground}`)}</b>{/if}</span><button type="button" class="text-button" onclick={onrecipients}>{t('Change')}</button></dd>
        </div>
      </dl>
      {#if who?.list && !who.refused && ground}
        {#if left > 0}
          <div class="form-row">
            <span class="button-row"><span class="form-label grow">{t('Do not get it ({count})', { count: left })}</span><button type="button" class="text-button" onclick={onrecipients}>{t('Show who')}</button></span>
            {@render held(why, onrecipients)}
          </div>
        {/if}
        {#if ground === 'business'}<p class="lead-line"><Icon name="info-circle" size="sm" /> {t('Every email says why the recipient gets it.')} {contacts(brand, who.first?.values.company)}</p>{/if}
        <p class="lead-line"><Icon name="shield-check" size="sm" /> {t(`kind.${ground}.checked`)}</p>
      {/if}
      {#if tests !== undefined}<Notice icon="info-circle">{t('Scope email is at Test only, so only the test addresses in the list get the email now: {who}. The others get nothing, and the email is then locked.', { who: people(tests) })}</Notice>{/if}
      <div class="form-row">
        <span class="form-label">{t('When should it go?')}</span>
        <Segmented
          label={t('When should it go?')}
          fill
          options={[
            { value: 'now', label: t('Now') },
            { value: 'later', label: t('At a certain time') },
          ]}
          value={form.when}
          onchange={(next) => (form.when = next)}
        />
        {#if at}{@render pick()}{/if}
      </div>
      {#if hinder !== undefined}<Notice>{hinder}</Notice>{/if}
      <div class="wide"><Button variant="primary" size="large" icon={at ? 'clock' : 'send'} disabled={now.busy === true || hinder !== undefined} onclick={() => void press()}>{label}</Button></div>
      <p class="hint">{at ? t('Until then you can change the time or stop the send.') : t('An email that has gone cannot be taken back. Send a test first if you are unsure.')}</p>
    {:else}
      <Skeleton width="lg" /><Skeleton /><Skeleton width="sm" />
    {/if}
  </aside>
</div>

{#if now.open === 'asking'}
  <Dialog title={t('{what} now?', { what: label })} onclose={() => (now = {})}>
    <p class="lead-line">{t('The email “{name}” goes at once, from {sender}. An email that has gone cannot be taken back.', { name, sender })}</p>
    <div class="button-row end">
      <Button onclick={() => (now = {})}>{t('Cancel')}</Button>
      <Button variant="primary" icon="send" onclick={() => void press()}>{t('Yes, send now')}</Button>
    </div>
  </Dialog>
{/if}

<style>
  .review {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1fr) var(--side-width);
    min-height: 0;
  }

  .stage {
    padding: var(--space-5);
    background: var(--bg-app);
  }

  .stage > * {
    max-width: var(--preview-text-width);
    margin-inline: auto;
  }

  .side {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-5) var(--space-4);
    border-left: var(--line) solid var(--border);
  }

  .side p,
  dl,
  dd,
  h2 {
    margin: 0;
  }

  h2 {
    font-size: var(--text-lg);
    font-weight: var(--weight-semibold);
  }

  .prop {
    grid-template-columns: var(--space-7) minmax(0, 1fr);
  }

  .outcome {
    display: grid;
    gap: var(--space-3);
    margin-bottom: var(--space-6);
  }

  .outcome h2 {
    font-size: var(--text-xl);
  }

  .mark {
    display: grid;
    flex: none;
    place-items: center;
    width: var(--control-height-lg);
    height: var(--control-height-lg);
    border-radius: var(--radius-full);
    background: var(--accent-subtle);
    color: var(--accent-text);
  }

  .mark.going,
  .mark.sent {
    background: var(--success-subtle);
    color: var(--success);
  }

  progress {
    width: 100%;
    accent-color: var(--success);
  }

  .wide :global(.button) {
    justify-content: center;
    width: 100%;
  }

  @container (width < 760px) {
    .review {
      grid-template-columns: minmax(0, 1fr);
      grid-auto-rows: max-content;
      overflow: auto;
    }

    .side {
      order: -1;
      border-left: 0;
    }
  }
</style>

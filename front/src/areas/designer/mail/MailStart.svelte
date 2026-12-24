<script lang="ts">
  import { onDestroy } from 'svelte';

  import { relativeDay } from '../lib/format.ts';
  import { MAIL } from '../lib/route.ts';
  import { keepsPlace, navigate } from '../lib/router.svelte.ts';
  import { t } from '../lib/text.ts';
  import Badge from '../ui/Badge.svelte';
  import Button from '../ui/Button.svelte';
  import EmptyState from '../ui/EmptyState.svelte';
  import Icon from '../ui/Icon.svelte';
  import Notice from '../ui/Notice.svelte';
  import PageTitle from '../ui/PageTitle.svelte';
  import Section from '../ui/Section.svelte';
  import Tabs from '../ui/Tabs.svelte';
  import Topbar from '../ui/Topbar.svelte';
  import Viewbar from '../ui/Viewbar.svelte';
  import BrandForm from './BrandForm.svelte';
  import { bodyOf, lookOf } from './document.ts';
  import { blankDesign } from './model.ts';
  import { type Kind, type Line, type Outcome, type Start, archive, copyOf, makeDesign, makeEmail, watchStart } from './store.ts';
  import Thumb from './Thumb.svelte';

  let { tab }: { tab: 'emails' | 'designs' | 'brand' | 'archive' } = $props();

  const PANEL = 'mail';

  const TABS = [
    { value: 'emails', label: t('Emails') },
    { value: 'designs', label: t('Designs') },
    { value: 'brand', label: t('Brand') },
    { value: 'archive', label: t('Archive') },
  ] as const;

  const ADDRESS = { emails: MAIL.home, designs: MAIL.designs, brand: MAIL.brand, archive: MAIL.archive } as const;

  let found = $state.raw<Start>();

  let failed = $state(false);

  let told = $state.raw<{ words: string; tone: 'success' | 'danger'; undo?: () => Promise<void> }>();

  let stop = () => {};

  function load() {
    stop();
    stop = watchStart((answer) => {
      failed = !answer.ok;

      if (answer.ok) found = answer.body;
    });
  }

  load();

  onDestroy(() => stop());

  const refuse = (message: string) => void (told = { words: message, tone: 'danger' });

  const lead = (kind: Kind, made: Outcome<string>) => (made.ok ? navigate(MAIL.designer(kind, made.body)) : refuse(made.message));

  const newDesign = async () => lead('design', await makeDesign(t('New design'), blankDesign()));

  const newEmail = async (design: Line) => lead('email', await makeEmail(design.id, bodyOf(design.doc)));

  const ARCHIVED = {
    email: (name: string) => t('The email {name} is archived and is under Archive.', { name }),
    design: (name: string) => t('The design {name} is archived and is under Archive. The drafts that follow it look as before.', { name }),
  } as const;

  async function duplicate(one: Line) {
    const { kind } = one.doc;
    const name = t('Copy of {name}', { name: one.name });
    const copy = await copyOf(one.doc, name, one.ground);

    if (!copy.ok) return refuse(copy.message);

    told = { words: t(`The ${kind} {name} is a copy of {original}.`, { name, original: one.name }), tone: 'success' };
  }

  async function shelve(kind: Kind, one: { id: string; name: string }, archived: boolean) {
    const moved = await archive(kind, one.id, archived);

    if (!moved.ok) return refuse(moved.message);

    told = { words: archived ? ARCHIVED[kind](one.name) : t(`The ${kind} {name} is back.`, { name: one.name }), tone: 'success', undo: () => shelve(kind, one, !archived) };
  }

  const STATE = { scheduled: t('Waits'), going: t('On its way'), sent: t('Sent'), stopped: t('Stopped') } as const;
</script>

<PageTitle title={{ emails: t('Mail'), designs: t('Designs'), brand: t('Brand'), archive: t('Archive') }[tab]} />

<Topbar title={t('Mail')} icon="mail">
  {#snippet end()}
    <Button variant="primary" icon="plus" href={MAIL.new}>{t('New email')}</Button>
  {/snippet}
</Topbar>
<Viewbar>
  <Tabs label={t('Mail')} tabs={TABS} value={tab} panel={PANEL} onchange={(next) => navigate(ADDRESS[next])} />
</Viewbar>

{#snippet picture({ doc }: Line, width: number, height: number)}
  {#if found}<Thumb look={lookOf(doc)} body={bodyOf(doc)} brand={found.brand.kit} {width} {height} />{/if}
{/snippet}

{#snippet line(email: Line)}
  <li class="row">
    <a class="open" href={MAIL.designer('email', email.id)}>
      <span class="framed-picture">{@render picture(email, 40, 50)}</span>
      <span class="names"><b class="one-line">{email.name}</b><span class="one-line">{t('Changed {when}', { when: relativeDay(email.at) })}</span></span>
      {#if email.state === 'draft'}
        <span class="muted one-line">{email.doc.kind === 'email' ? (email.doc.design?.name ?? t('Empty page')) : ''}</span>
        <span class="go">{t('Continue')}<Icon name="arrow-right" size="sm" /></span>
      {:else}
        <span><Badge tone={email.state === 'sent' ? 'success' : 'neutral'}>{STATE[email.state]}</Badge></span>
        <span class="go">{t('Open')}<Icon name="arrow-right" size="sm" /></span>
      {/if}
    </a>
    <Button size="small" variant="ghost" onclick={() => void duplicate(email)}>{t('Duplicate')}</Button>
    <Button size="small" variant="ghost" onclick={() => void shelve('email', email, true)}>{t('Move to archive')}</Button>
  </li>
{/snippet}

<div class="scroll-pane" id={PANEL} role="tabpanel" aria-labelledby="{PANEL}-{tab}" {@attach keepsPlace}>
  {#if told}
    <div class="told">
      <Notice tone={told.tone} icon={told.tone === 'success' ? 'check' : 'alert-triangle'}>
        {told.words}
        {#snippet action()}
          {#if told?.undo}<Button size="small" onclick={() => void told?.undo?.()}>{t('Undo')}</Button>{/if}
          <Button size="small" variant="ghost" onclick={() => (told = undefined)}>{t('Close')}</Button>
        {/snippet}
      </Notice>
    </div>
  {/if}
  {#if failed && !found}
    <EmptyState icon="alert-triangle" title={t('Mail could not be fetched right now')}>
      {t('What is saved is still there. Try again in a moment.')}
      {#snippet action()}
        <Button size="large" onclick={load}>{t('Try again')}</Button>
      {/snippet}
    </EmptyState>
  {:else if found}
    {const { brand, designs, emails, archived } = $derived(found)}
    {#if tab === 'emails'}
      <div class="mail-page">
        {#if emails.length === 0}
          <EmptyState icon="mail" title={t('No emails yet')}>
            {t('Start with a new email. You choose a design and write the words yourself.')}
            {#snippet action()}
              <Button variant="primary" size="large" icon="plus" href={MAIL.new}>{t('New email')}</Button>
            {/snippet}
          </EmptyState>
        {:else}
          {const drafts = $derived(emails.filter((email) => email.state === 'draft'))}
          {const gone = $derived(emails.filter((email) => email.state !== 'draft'))}
          <Section title={t('Drafts')} count={drafts.length}>
            <ul class="rows">
              {#each drafts as email (email.id)}{@render line(email)}{/each}
            </ul>
          </Section>
          {#if gone.length > 0}
            <Section title={t('Scheduled and sent')} count={gone.length}>
              <ul class="rows">
                {#each gone as email (email.id)}{@render line(email)}{/each}
              </ul>
            </Section>
          {/if}
        {/if}
      </div>
    {:else if tab === 'designs'}
      <div class="mail-page">
        <div class="lead">
          <div>
            <h2 class="page-title">{t('Designs')}</h2>
            <p class="page-lead">{t('A design is how an email looks: the page style, header, footer and how the sections are arranged. The words are written in each email, and the drafts follow their design when it changes.')}</p>
          </div>
          <Button icon="plus" onclick={() => void newDesign()}>{t('New design')}</Button>
        </div>
        <div class="picture-grid">
          {#each designs as design (design.id)}
            <article class="design">
              <a class="framed-picture large" href={MAIL.designer('design', design.id)} aria-label={t('Change the design {name}', { name: design.name })}>{@render picture(design, 252, 290)}</a>
              <div class="names">
                <b class="one-line">{design.name}</b>
                <span class="one-line">{design.usedBy === 0 ? t('No draft follows it') : t('{count} drafts follow it', { count: design.usedBy })} · {t('changed {when}', { when: relativeDay(design.at) })}</span>
              </div>
              <div class="button-row">
                <Button size="small" icon="plus" onclick={() => void newEmail(design)}>{t('New email')}</Button>
                <Button size="small" variant="ghost" href={MAIL.designer('design', design.id)}>{t('Change the design')}</Button>
                <Button size="small" variant="ghost" onclick={() => void duplicate(design)}>{t('Duplicate')}</Button>
                <Button size="small" variant="ghost" onclick={() => void shelve('design', design, true)}>{t('Move to archive')}</Button>
              </div>
            </article>
          {:else}
            <p class="nothing">{t('There is no design yet. Make one, or start an email on an empty page and save its look as a design.')}</p>
          {/each}
        </div>
      </div>
    {:else if tab === 'archive'}
      <div class="mail-page">
        <div class="lead">
          <div>
            <h2 class="page-title">{t('Archive')}</h2>
            <p class="page-lead">{t('What is archived does not show in the lists but stays as it was. Nothing is removed. A draft follows its design even when the design is archived.')}</p>
          </div>
        </div>
        {#each [{ kind: 'email', title: t('Emails'), rows: archived.emails }, { kind: 'design', title: t('Designs'), rows: archived.designs }] as const as { kind, title, rows } (kind)}
          <Section {title} count={rows.length}>
            <ul class="rows shelf">
              {#each rows as one (one.id)}
                <li class="row">
                  <span class="open">
                    <span class="framed-picture">{@render picture(one, 40, 50)}</span>
                    <span class="names"><b class="one-line">{one.name}</b><span class="one-line">{t('Changed {when}', { when: relativeDay(one.at) })}</span></span>
                  </span>
                  <Button size="small" onclick={() => void shelve(kind, one, false)}>{t('Take back')}</Button>
                </li>
              {:else}
                <li class="nothing">{kind === 'email' ? t('No email is archived.') : t('No design is archived.')}</li>
              {/each}
            </ul>
          </Section>
        {/each}
      </div>
    {:else}
      <BrandForm stored={brand} {designs} />
    {/if}
  {/if}
</div>

<style>
  .rows {
    margin: 0;
    padding: 0;
    border-bottom: var(--line) solid var(--border);
    list-style: none;
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: 0 var(--space-3) 0 0;
    font-size: var(--text-sm);
  }

  .row + .row {
    border-top: var(--line) solid var(--border);
  }

  .open {
    display: grid;
    flex: 1;
    grid-template-columns: auto minmax(0, 1fr) var(--column-sm) auto;
    align-items: center;
    column-gap: var(--space-4);
    min-width: 0;
    padding: var(--space-2) var(--space-3);
    color: inherit;
    text-decoration: none;
  }

  a.open:hover {
    background: var(--bg-hover);
  }

  .told {
    max-width: var(--mail-page-width);
    margin: 0 auto;
    padding: var(--space-4) var(--space-5) 0;
  }

  .shelf {
    margin-bottom: var(--space-5);
  }

  .names {
    display: grid;
    gap: var(--line);
    min-width: 0;
  }

  .names b {
    font-size: var(--text-md);
    font-weight: var(--weight-medium);
  }

  .names span {
    color: var(--text-tertiary);
    font-size: var(--text-xs);
  }

  .row .names span {
    font-size: var(--text-sm);
  }

  .go {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--text-secondary);
    font-weight: var(--weight-medium);
  }

  .open:hover .go {
    color: var(--accent-text);
  }

  .lead {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-5);
  }

  .design {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2h);
  }

  .design .names b {
    font-weight: var(--weight-semibold);
  }

  .picture-grid .nothing {
    grid-column: 1 / -1;
  }

  @container (width < 640px) {
    .row {
      flex-wrap: wrap;
      padding: 0 var(--space-2) var(--space-2);
    }

    .open {
      flex: 0 0 100%;
      grid-template-columns: auto minmax(0, 1fr) auto;
      padding-inline: 0;
    }

    .open .muted,
    a.open .go {
      display: none;
    }
  }
</style>

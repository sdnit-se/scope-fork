<script module lang="ts">
  import { t } from '../lib/text.ts';
  import Avatar from '../ui/Avatar.svelte';

  export { letter };
</script>

<script lang="ts">
  import { onDestroy } from 'svelte';

  import { monthText } from '../lib/format.ts';
  import { MAIL } from '../lib/route.ts';
  import { leave } from '../lib/router.svelte.ts';
  import Button from '../ui/Button.svelte';
  import EmptyState from '../ui/EmptyState.svelte';
  import Icon from '../ui/Icon.svelte';
  import { initial } from '../ui/initial.ts';
  import MenuButton from '../ui/MenuButton.svelte';
  import PageTitle from '../ui/PageTitle.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import { lookOf } from './document.ts';
  import { MOBILE } from './look.ts';
  import { RECIPIENTS } from './model.ts';
  import { type Around, type Drawn, type Kind, type No, type Opened, type Outcome, drawn, watchAround, watchOpen } from './store.ts';

  let { kind, id }: { kind: Kind; id: string } = $props();

  let now = $state.raw<Opened>();

  let around = $state.raw<Around>();

  let problem = $state.raw<'missing' | 'failed'>();

  let reader = $state(RECIPIENTS[0]?.id ?? '');

  let view = $state<'drawn' | 'text'>('drawn');

  let said = $state.raw<{ of: string; answer: Outcome<Drawn> }>();

  const refused = (no: No) => (problem = no.code === 'unknown' ? 'missing' : 'failed');

  let stops: (() => void)[] = [];

  function load() {
    stops = [watchOpen(initial(() => kind), initial(() => id), (answer) => (answer.ok ? (now = answer.body) : refused(answer))), watchAround((answer) => (answer.ok ? (around = answer.body) : refused(answer)))];
  }

  const unload = () => stops.forEach((stop) => stop());

  load();

  onDestroy(unload);

  const found = $derived(now && around && { doc: now.doc, sender: around.brand.kit.name });

  const recipient = $derived(RECIPIENTS.find((each) => each.id === reader) ?? RECIPIENTS[0]);

  const email = $derived(kind === 'email');

  const width = $derived(found ? lookOf(found.doc).page.width : 600);

  const words = $derived(said?.of === recipient?.id && said?.answer.ok ? said.answer.body : undefined);

  const subject = $derived(!email ? t("The email's subject") : words ? words.subject || t('No subject yet') : '');

  const preheader = $derived(email ? (words?.preheader ?? '') : t('The line shown after the subject in the inbox'));

  $effect(() => {
    if (!found || !recipient) return;

    let late = false;
    const of = recipient.id;

    void drawn(kind, id, { ...recipient.values, month: monthText(new Date()) }).then((answer) => {
      if (!late) said = { of, answer };
    });

    return () => (late = true);
  });

  const back = () => leave(MAIL.designer(kind, id));
</script>

<PageTitle title={t('Preview {name}', { name: found?.doc.name ?? '' })} />

<!-- A new one for each page. One that is given another while it is still loading can stay empty. -->
{#snippet page(html: string, title: string)}
  {#key html}
    <iframe class="mail" {title} srcdoc={html} sandbox=""></iframe>
  {/key}
{/snippet}

{#snippet letter(from: string, line: string, after: string, to: string, html: string, title: string)}
  <div class="inbox">
    <Avatar name={from} size="md" />
    <div class="lines">
      <span><b>{from.split(' <')[0]}</b> <span class="none">{from.includes(' <') ? from.slice(from.indexOf('<')) : ''}</span></span>
      <span class="subject">{line}</span>
      <span class="none one-line">{after}</span>
    </div>
    {#if to}<span class="none to">{t('to {address}', { address: to })}</span>{/if}
  </div>
  {@render page(html, title)}
{/snippet}


{#if problem}
  <EmptyState icon={problem === 'missing' ? 'search' : 'alert-triangle'} title={problem === 'failed' ? t('The preview could not be fetched right now') : kind === 'design' ? t('The design no longer exists') : t('The email no longer exists')} level={1}>
    {#snippet action()}
      {#if problem === 'failed'}
        <Button size="large" onclick={() => (unload(), (problem = undefined), load())}>{t('Try again')}</Button>
      {:else}
        <Button href={MAIL.home} size="large">{t('Go to Mail')}</Button>
      {/if}
    {/snippet}
  </EmptyState>
{:else if found && recipient}
  <div class="preview">
    <header class="flow-bar">
      <Button variant="ghost" icon="arrow-left" onclick={back}>{t('Back')}</Button>
      <h1>{t('Preview')}</h1>
      <span class="grow"></span>
      {#if email}
        <span class="label">{t('Show as')}</span>
        <MenuButton label={t('Show as recipient')} icon="user" options={RECIPIENTS.map((each) => ({ value: each.id, label: each.name }))} value={recipient.id} onchange={(next) => (reader = next)} />
      {/if}
      <Segmented
        label={t('How the email is shown')}
        options={[
          { value: 'drawn', label: t('As it looks') },
          { value: 'text', label: t('Text only') },
        ]}
        value={view}
        onchange={(next) => (view = next)}
      />
      <span class="grow"></span>
    </header>
    <div class="stage">
      {#if view === 'text'}
        <section class="frame text" aria-label={t('Text only')}>
          <div class="frame-head"><Icon name="file-text" size="sm" />{t('Text only, for email programs that do not show pictures')}</div>
          <pre>{said && !said.answer.ok ? t('The text version could not be fetched right now. Try again in a moment.') : (words?.text ?? '')}</pre>
        </section>
      {:else}
        <section class="frame" aria-label={t('Computer')} style:width="{width + 42}px">
          <div class="frame-head"><Icon name="device-desktop" size="sm" />{t('Computer')}</div>
          {@render letter(found.sender, subject, preheader, recipient.mail, words?.html ?? '', t('The email on a computer'))}
        </section>
        <section class="frame phone" aria-label={t('Mobile')} style:width="{MOBILE.width + 2}px">
          <div class="frame-head"><Icon name="device-mobile" size="sm" />{t('Mobile')}</div>
          <div class="phone-head"><b>{found.sender}</b><span class="one-line">{subject}</span></div>
          {@render page(words?.html ?? '', t('The email on a mobile'))}
        </section>
      {/if}
    </div>
  </div>
{/if}

<style>
  .preview {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    background: var(--bg-surface);
  }

  h1 {
    margin: 0 0 0 var(--space-2);
    font-size: var(--text-md);
    font-weight: var(--weight-semibold);
  }

  .label {
    color: var(--text-tertiary);
    font-size: var(--text-sm);
  }

  .stage {
    display: flex;
    flex: 1;
    align-items: flex-start;
    justify-content: center;
    gap: var(--space-5);
    min-height: 0;
    overflow: auto;
    padding: var(--space-5);
    background: var(--bg-app);
  }

  .frame {
    flex: none;
    overflow: hidden;
    border: var(--line) solid var(--border-strong);
    border-radius: var(--radius-lg);
    background: var(--bg-surface);
    box-shadow: var(--shadow-sm);
  }

  .frame.text {
    width: min(100%, var(--preview-text-width));
  }

  .frame-head {
    display: flex;
    align-items: center;
    gap: var(--space-1h);
    height: var(--header-height);
    padding: 0 var(--space-3);
    border-bottom: var(--line) solid var(--border);
    color: var(--text-secondary);
    font-size: var(--text-xs);
    font-weight: var(--weight-medium);
  }

  .inbox {
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-bottom: var(--line) solid var(--border);
    font-size: var(--text-sm);
  }

  .lines {
    display: grid;
    flex: 1;
    gap: var(--line);
    min-width: 0;
  }

  .subject {
    font-size: var(--text-md);
    font-weight: var(--weight-semibold);
  }

  .to {
    flex: none;
    font-size: var(--text-xs);
  }

  .phone {
    border-radius: var(--phone-radius);
  }

  .phone-head {
    display: grid;
    gap: var(--line);
    padding: var(--space-2h) var(--space-4);
    border-bottom: var(--line) solid var(--border);
    font-size: var(--text-sm);
  }

  .phone-head span {
    color: var(--text-secondary);
  }

  .mail {
    display: block;
    width: 100%;
    height: var(--preview-height);
    border: 0;
    background: var(--email-paper);
  }

  .phone .mail {
    height: min(var(--phone-height), var(--preview-height));
  }

  pre {
    margin: 0;
    padding: var(--space-5);
    color: var(--text);
    font: var(--text-sm) / 1.6 var(--font-mono);
    white-space: pre-wrap;
  }
</style>

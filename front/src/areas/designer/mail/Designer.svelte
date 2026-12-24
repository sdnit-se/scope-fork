<script lang="ts">
  import { onDestroy } from 'svelte';

  import { relativeDay } from '../lib/format.ts';
  import { MAIL } from '../lib/route.ts';
  import { navigate, router } from '../lib/router.svelte.ts';
  import { LOCALE, t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import EmptyState from '../ui/EmptyState.svelte';
  import Icon from '../ui/Icon.svelte';
  import { initial } from '../ui/initial.ts';
  import Notice from '../ui/Notice.svelte';
  import PageTitle from '../ui/PageTitle.svelte';
  import Topbar from '../ui/Topbar.svelte';
  import Canvas from './Canvas.svelte';
  import DesignHistory from './DesignHistory.svelte';
  import { designFrom, fresh, lookOf, withHeader } from './document.ts';
  import { Editor } from './editor.svelte.ts';
  import Inspector from './Inspector.svelte';
  import { firstWords } from './look.ts';
  import { type SavedSection, type Section, limits } from './model.ts';
  import PartsPanel from './PartsPanel.svelte';
  import Recipients from './Recipients.svelte';
  import Review from './Review.svelte';
  import { Saving, type Standing } from './saving.ts';
  import SendTest from './SendTest.svelte';
  import { type Around, type Kind, type Opened, type Outcome, type State, type Version, type Write, archive, copyOf, follow as followed, keepSection, makeDesign, makeEmail, save, saveLast, watchAround, watchOpen } from './store.ts';
  import Thumb from './Thumb.svelte';
  import { type Left, Unsaved } from './unsaved.ts';

  let { member, kind, id }: { member: string; kind: Kind; id: string } = $props();

  const [unsaved, email] = initial(() => [new Unsaved(member, kind, id), kind === 'email'] as const);

  let editor = $state.raw<Editor>();

  type Keeper = Saving<Write, { revision: number }>;

  let saving = $state.raw<Keeper>();

  let standing = $state.raw<Standing>({ is: 'saved' });

  let problem = $state.raw<'missing' | 'failed'>();

  let saved = $state.raw<SavedSection[]>([]);

  type Copy = Left & { why: keyof typeof WHY };

  let copies = $state.raw<Copy[]>([]);

  let choosing = $state(false);

  let changing = $state(false);

  let history = $state(false);

  let testing = $state(false);

  let said = $state('');

  let status = $state<State>('draft');

  let recipients = $state<Recipients>();

  let canvas = $state<Canvas>();

  let quiet: ReturnType<typeof setTimeout> | undefined;

  const current = $derived(router.route.screen === 'designer' ? ['recipients', 'review'].indexOf(router.route.step ?? '') + 1 : 0);

  const locked = $derived(status !== 'draft');

  const title = $derived(editor?.doc.name ?? (email ? t('Email') : t('Design')));

  function say(words: string) {
    said = words;
    clearTimeout(quiet);
    quiet = setTimeout(() => (said = ''), 6000);
  }

  let heard: { now?: Opened; around?: Around } = {};

  let unwatch = () => {};

  /** Opens it anew, with what was not saved in time last time handed over first. */
  async function open() {
    unwatch();
    saving?.stop();
    [heard, saving] = [{}, undefined];

    const waiting: Copy[] = [];
    let handed = false;

    for (const left of unsaved.left()) {
      const outcome = await save(kind, id, left.write);

      handed ||= outcome.ok;

      if (outcome.ok || outcome.code === 'taken' || (outcome.code === 'unknown' && outcome.field === undefined)) unsaved.forget(left.write);
      else if (!['busy', 'broken', 'unsure', 'signed-out'].includes(outcome.code)) waiting.push({ ...left, why: outcome.code === 'moved' ? 'conflict' : 'refused' });
    }

    [copies, choosing] = [waiting, waiting.length > 0];

    if (handed) say(t('What you did last was not saved in time last time. Now it is saved.'));

    if (gone) return;

    const stops = [watchOpen(kind, id, (answer) => hear('now', answer)), watchAround((answer) => hear('around', answer))];

    unwatch = () => stops.forEach((stop) => stop());
  }

  let gone = false;

  void open();

  /** What somebody does elsewhere shows here at once. Only whoever has nothing unsaved gets the words of others. */
  function hear<What extends keyof typeof heard>(what: What, answer: Outcome<NonNullable<(typeof heard)[What]>>) {
    if (!answer.ok) return void (editor === undefined && (problem = answer.code === 'unknown' ? 'missing' : 'failed'));

    heard = { ...heard, [what]: answer.body };

    const { now, around } = heard;

    if (!now || !around) return;

    [saved, status, problem] = [around.sections, now.state, undefined];

    if (!editor || !saving || (now.revision > saving.revision && saving.clean && standing.is === 'saved' && !changing)) begin(now, around);

    if (!editor) return;

    [editor.brand, editor.designs, editor.followers] = [around.brand.kit, around.designs, now.followers];

    if (now.doc.kind === 'email') editor.follow({ look: now.doc.look, design: now.doc.design });
  }

  function begin(now: Opened, around: Around) {
    const made = new Editor(now.doc, around.brand.kit, around.designs);
    const tab = crypto.randomUUID();

    const keeper: Keeper = new Saving({
      revision: now.revision,
      draft: (sequence): Write => ({ revision: keeper.revision, saveId: { editor: tab, sequence }, name: made.draft.name.trim() || now.doc.name, content: made.draft.content }),
      send: (write) => save(kind, id, write),
      last: (write) => saveLast(kind, id, write),
      keep: (write) => unsaved.keep(write),
      forget: (write) => unsaved.forget(write),
      standing: (answer) => (standing = answer),
    });

    made.onchange = () => keeper.touch();

    if (editor === undefined && now.state !== 'draft' && current === 0) navigate(MAIL.review(id), true);

    saving?.stop();
    [saving, editor, standing] = [keeper, made, { is: 'saved' }];
  }

  const leaving = () => saving?.close();

  addEventListener('pagehide', leaving);

  onDestroy(() => {
    removeEventListener('pagehide', leaving);
    clearTimeout(quiet);
    gone = true;
    unwatch();
    leaving();
    saving?.stop();
  });

  async function go(address: string) {
    await saving?.settle();
    navigate(address);
  }

  async function settled(): Promise<boolean> {
    if (await saving?.settle()) return true;

    say(t(`The ${kind} is not saved yet. Try again when it says Saved.`));

    return false;
  }

  async function saveSection(name: string, section: Section) {
    const outcome = await keepSection(name, fresh(section));

    say(outcome.ok ? t('The section is saved and is under Sections on the left.') : outcome.message);
  }

  async function forgetSection(one: SavedSection) {
    const outcome = await archive('section', one.id, true);

    if (!outcome.ok) say(outcome.message);
  }

  async function follow(design: string | null): Promise<boolean> {
    if (!editor || !saving || !(await settled())) return false;

    changing = true;

    const { name, content } = editor.draft;
    const outcome = await followed(id, { revision: saving.revision, saveId: { editor: crypto.randomUUID(), sequence: 1 }, name, content }, design).finally(() => (changing = false));

    if (!outcome.ok) {
      say(outcome.message);

      return false;
    }

    saving.revision = outcome.body.revision;
    editor.select({ layer: 'page' });

    return true;
  }

  async function saveAsDesign(name: string): Promise<boolean> {
    if (!editor || !(await settled())) return false;

    const made = await makeDesign(name, designFrom(editor.doc));

    if (!made.ok || !(await follow(made.body))) return false;

    say(t('The design {name} is now under Designs, and the email follows it.', { name }));

    return true;
  }

  function lead(to: Kind, made: Outcome<string>, replace = false) {
    if (made.ok) navigate(MAIL.designer(to, made.body), replace);
    else say(made.message);
  }

  async function newFromDesign() {
    if (editor?.doc.kind === 'design' && (await settled())) lead('email', await makeEmail(id, editor.doc.content.starter));
  }

  async function copyToSend() {
    if (editor) lead('email', await copyOf(editor.doc, undefined, heard.now?.ground));
  }

  async function keepAsCopy() {
    if (!editor || !saving) return;

    const made = await copyOf(editor.doc, `${editor.draft.name.trim() || title} (kopia)`.slice(0, limits.Name.max), heard.now?.ground);

    if (made.ok) {
      saving.abandon();
      saving = undefined;
    }

    lead(kind, made, true);
  }

  /** A design as it was, which can be undone like any other change. */
  function restore({ name, content }: Version) {
    if (editor?.doc.kind !== 'design') return;

    history = false;
    editor.change({ kind: 'design', name, content }, undefined, { layer: 'page' });
    say(editor.said?.words ?? t('The design is as it was then. The drafts that follow it change with it.'));
  }

  function discard(copy: Copy) {
    unsaved.forget(copy.write);
    copies = copies.filter((each) => each !== copy);
    choosing = copies.length > 0;
  }

  function use(copy: Copy) {
    if (!editor) return;

    const [doc, { name, content }] = [editor.doc, copy.write];

    editor.change(doc.kind === 'design' ? ('page' in content ? { ...doc, name, content } : doc) : 'page' in content ? doc : { ...doc, name, content }, undefined, { layer: 'page' });
    discard(copy);
  }

  function shortcut(event: KeyboardEvent) {
    if (!editor || event.defaultPrevented || current > 0 || locked) return;

    const at = document.activeElement;
    const typing = at instanceof HTMLElement && (at.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(at.tagName));
    const command = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();

    if (command && key === 'z') {
      event.preventDefault();

      if (event.shiftKey) editor.redo();
      else editor.undo();
    } else if (command && key === 'y') {
      event.preventDefault();
      editor.redo();
    } else if (command && key === 'd' && !typing) {
      event.preventDefault();
      editor.duplicate();
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && !typing && editor.selection.layer !== 'page' && document.querySelector('dialog[open]') === null) {
      event.preventDefault();
      editor.remove();
    } else if (event.key === 'Escape' && at instanceof HTMLElement && at.isContentEditable) {
      event.preventDefault();
      at.blur();
    } else if (event.key === 'Escape' && editor.selection.layer !== 'page' && !typing) {
      event.preventDefault();
      editor.selectOut();
    }
  }

  const STEPS = [t('Compose'), t('Recipients'), t('Review and send')] as const;

  const WHY = {
    conflict: t('Someone else saved before you.'),
    refused: t('It could not be saved as it was.'),
  } as const;

  const wordsOf = ({ content }: Copy['write']): string => ('subject' in content && content.subject !== '' ? content.subject : (('sections' in content ? content.sections : content.starter).map(firstWords).find((words) => !words.startsWith(t('Section'))) ?? ''));
</script>

<PageTitle {title} />

<svelte:document onkeydown={shortcut} />

{#if problem}
  <Topbar title={problem === 'failed' ? t('Mail') : t(`The ${kind} does not exist`)} parent={{ label: t('Mail'), href: email ? MAIL.home : MAIL.designs }} />
  {#if problem === 'failed'}
    <EmptyState icon="alert-triangle" title={t(`The ${kind} could not be opened right now`)}>
      {t('What you have done before is saved. Try again in a moment.')}
      {#snippet action()}
        <Button size="large" onclick={() => void open()}>{t('Try again')}</Button>
      {/snippet}
    </EmptyState>
  {:else}
    <EmptyState icon="search" title={t(`The ${kind} no longer exists`)}>
      {#snippet action()}
        <Button href={MAIL.home} size="large">{t('Go to Mail')}</Button>
      {/snippet}
    </EmptyState>
  {/if}
{:else if editor}
  {const doc = $derived(editor.doc)}
  {const live = $derived(editor)}
  <div class="designer" inert={changing}>
    <header class="flow-bar">
      <Button variant="ghost" icon="arrow-left" onclick={() => void go(email ? MAIL.home : MAIL.designs)}>{email ? t('Mail') : t('Designs')}</Button>
      {#if !email}<span class="kind">{t('Design')}</span>{/if}
      <input class="name" aria-label={email ? t("The email's name") : t("The design's name")} value={doc.name} maxlength={limits.Name.max} spellcheck="false" disabled={locked} oninput={(event) => live.change({ ...doc, name: event.currentTarget.value }, 'doc:name')} />
      <span class={['status', { refused: standing.is !== 'saved' && standing.is !== 'saving' && standing.is !== 'unsaved' }]} role="status">
        {#if said !== ''}
          <Icon name="check" size="sm" />{said}
        {:else if locked}
          <Icon name="lock" size="sm" />{t('Locked')}
        {:else if standing.is === 'saving' || standing.is === 'unsaved' || recipients?.isSaving()}
          {t('Saving …')}
        {:else if standing.is === 'saved'}
          <Icon name="check" size="sm" />{t('Saved')}
        {:else}
          <Icon name="alert-triangle" size="sm" />{t('Not saved')}
        {/if}
      </span>
      {#if copies.length > 0 && !choosing}
        <Button size="small" icon="alert-triangle" onclick={() => (choosing = true)}>{t('{count} texts were not saved', { count: copies.length })}</Button>
      {/if}
      {#if email}
        <nav class="steps" aria-label={t('Steps')}>
          {#each STEPS as step, at (step)}
            {#if at > 0}<span class="rule"></span>{/if}
            {#if at === current}
              <span class="step on" aria-current="step"><span class="number">{at + 1}</span>{step}</span>
            {:else}
              <button type="button" class={['step', { done: at < current }]} disabled={current === 1 && at === 2 && !locked && !recipients?.canReview()} onclick={() => void go([MAIL.designer('email', id), MAIL.recipients(id), MAIL.review(id)][at] ?? '')}>
                <span class="number">{#if at < current}<Icon name="check" size="sm" />{:else}{at + 1}{/if}</span>{step}
              </button>
            {/if}
          {/each}
        </nav>
      {:else}
        <span class="grow"></span>
        <Button variant="ghost" icon="history" onclick={() => (history = true)}>{t('History')}</Button>
      {/if}
      <Button icon="eye" onclick={() => void go(MAIL.preview(kind, id))}>{t('Preview')}</Button>
      {#if email && !locked}<Button icon="send" onclick={() => (testing = true)}>{t('Send a test')}</Button>{/if}
      {#if !email}
        <Button icon="plus" onclick={() => void newFromDesign()}>{t('New email with the design')}</Button>
        <Button variant="primary" onclick={() => void go(MAIL.designs)}>{t('Done')}</Button>
      {/if}
    </header>
    {#if standing.is === 'conflict'}
      <Notice flush>
        {t(`The ${kind} has changed somewhere else, by someone else or in another tab. What you do here is therefore not saved over it. Your version is still here, in this browser.`)}
        {#snippet action()}
          <Button size="small" onclick={() => void open()}>{t('Show the saved version')}</Button>
          <Button size="small" variant="primary" onclick={() => void keepAsCopy()}>{t(`Save my version as a new ${kind}`)}</Button>
        {/snippet}
      </Notice>
    {:else if standing.is === 'retrying'}
      <Notice flush>{t('The CRM cannot be reached right now. What you have done stays here and saves itself as soon as it can.')}</Notice>
    {:else if standing.is === 'refused'}
      <Notice flush tone="danger">
        {#if standing.why.startsWith('There are more than')}
          {t(`The ${kind} has become too big to save. Everything is still here on the page. Remove text or a section, and it is saved again.`)}
        {:else}
          {t(`The last thing you changed could not be saved. Everything is still here on the page. Change it again, or choose Undo, and the ${kind} is saved as usual.`)}
        {/if}
        {#snippet action()}
          <Button size="small" disabled={!live.canUndo} onclick={() => live.undo()}>{t('Undo')}</Button>
        {/snippet}
      </Notice>
    {:else if standing.is === 'gone'}
      <Notice flush tone="danger">
        {#if standing.why === 'archived'}
          {t(`The ${kind} is archived and cannot be changed. What you did is still here. Take it back from the archive to continue.`)}
        {:else}
          {t(`The ${kind} no longer exists, so what you do here is not saved.`)}
        {/if}
        {#snippet action()}
          <Button size="small" href={MAIL.archive}>{t('Open Archive')}</Button>
        {/snippet}
      </Notice>
    {/if}
    {#if locked && current < 2}
      <Notice flush icon="lock">
        {t('This mail waits to go or has gone. Stop it first, or make a copy.')}
        {#snippet action()}
          <Button size="small" icon="copy" onclick={() => void copyToSend()}>{t('Make a copy')}</Button>
        {/snippet}
      </Notice>
    {/if}
    {#if current === 2}
      <Review {id} name={doc.name} brand={live.brand.name} onrecipients={() => void go(MAIL.recipients(id))} oncopy={() => void copyToSend()} />
    {:else if current === 1}
      <Recipients bind:this={recipients} {id} brand={live.brand.name} {locked} onback={() => void go(MAIL.designer('email', id))} onnext={() => void go(MAIL.review(id))} />
    {:else}
    <div class="panes" inert={locked}>
      <PartsPanel
        look={lookOf(doc)}
        design={!email}
        brand={live.brand}
        {saved}
        oncarry={(event, what, label, icon) => canvas?.carry(event, { fresh: what }, label, icon)}
        onadd={(what) => canvas?.add(what)}
        onforget={(one) => void forgetSection(one)}
        said={live.said?.list ? live.said.words : undefined}
      />
      <Canvas bind:this={canvas} editor={live} onrefused={say} followers={live.followers.length} />
      <Inspector editor={live} onsavesection={(name, section) => void saveSection(name, section)} onsavedesign={saveAsDesign} onfollow={follow} onopendesign={(design) => void go(MAIL.designer('design', design))} onheader={() => live.change(withHeader(live.doc))} />
    </div>
    {/if}
  </div>

  {#if choosing}
    <Dialog title={t('Text that was not saved')} wide onclose={() => (choosing = false)}>
      <p class="lead-line">{t(`This could not be saved in the ${kind} when you last had it open. Nothing is lost. Choose what to do with each text.`, { count: copies.length })}</p>
      <ul class="stacked">
        {#each copies as copy (copy.write.saveId.editor)}
          {const { name, content } = $derived(copy.write)}
          <li class="boxed pictured-row">
            <div class="framed-picture"><Thumb look={'starter' in content ? content : lookOf(doc)} body={'starter' in content ? content.starter : content.sections} brand={live.brand} width={132} height={150} /></div>
            <div class="about">
              <b>{name}</b>
              {#if wordsOf(copy.write) !== ''}<span class="one-line">{wordsOf(copy.write)}</span>{/if}
              <span>{t('Written {when}.', { when: relativeDay(new Date(copy.at).toISOString()) })} {WHY[copy.why]}</span>
              <div class="button-row">
                <Button size="small" variant="primary" onclick={() => use(copy)}>{t('Use this text')}</Button>
                <Button size="small" onclick={() => discard(copy)}>{t('Throw it away')}</Button>
              </div>
            </div>
          </li>
        {/each}
      </ul>
      <p class="lead-line">{t(`If you use a text, it takes the place of what is in the ${kind} now. Undo brings it back.`)}</p>
      <div class="button-row end"><Button onclick={() => (choosing = false)}>{t('Decide later')}</Button></div>
    </Dialog>
  {/if}

  {#if testing}
    <SendTest {id} settle={() => saving?.settle() ?? Promise.resolve(false)} onclose={() => (testing = false)} />
  {/if}

  {#if history}
    <DesignHistory {id} brand={live.brand} onrestore={async (version) => ((await settled()) ? restore(version) : undefined)} onclose={() => (history = false)} />
  {/if}
{/if}

<style>
  .designer {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    background: var(--bg-surface);
    container-type: inline-size;
  }

  .kind {
    flex: none;
    padding: var(--line) var(--space-2);
    border-radius: var(--radius-full);
    background: var(--hue-7-bg);
    color: var(--hue-7-ink);
    font-size: var(--text-xs);
    font-weight: var(--weight-medium);
  }

  .name {
    flex: 0 100 auto;
    min-width: var(--skeleton-md);
    max-width: var(--name-width);
    height: var(--control-height);
    padding: 0 var(--space-2);
    border: var(--line) solid transparent;
    border-radius: var(--radius-md);
    background: none;
    color: var(--text);
    font: inherit;
    font-weight: var(--weight-semibold);
    text-overflow: ellipsis;
    field-sizing: content;
  }

  .name:hover {
    border-color: var(--border-strong);
  }

  .name:focus-visible {
    border-color: var(--accent);
    border-radius: var(--radius-md);
    box-shadow: 0 0 0 var(--ring) var(--accent-subtle);
  }

  .status {
    display: inline-flex;
    flex: 0 1 auto;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
    overflow: hidden;
    color: var(--text-tertiary);
    font-size: var(--text-xs);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .status.refused {
    color: var(--danger);
  }

  .steps {
    display: flex;
    flex: 1 0 auto;
    align-items: center;
    justify-content: safe center;
    gap: var(--space-2);
    min-width: 0;
    overflow: hidden;
  }

  .rule {
    width: var(--icon-lg);
    height: var(--line);
    background: var(--border-strong);
  }

  .step {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--control-height-sm);
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--text-tertiary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    white-space: nowrap;
  }

  button.step:enabled {
    cursor: pointer;
  }

  button.step:enabled:hover {
    background: var(--bg-hover);
    color: var(--text);
  }

  .step.on {
    color: var(--text);
  }

  .number {
    display: grid;
    place-items: center;
    width: var(--icon-lg);
    height: var(--icon-lg);
    border: var(--line) solid var(--border-strong);
    border-radius: var(--radius-full);
    font-size: var(--text-2xs);
    font-variant-numeric: tabular-nums;
  }

  .step.done .number {
    border-color: var(--success);
    color: var(--success);
  }

  .step.on .number {
    border-color: var(--text);
    background: var(--text);
    color: var(--bg-surface);
  }

  .panes {
    display: grid;
    flex: 1;
    grid-template-columns: var(--parts-width) minmax(0, 1fr) var(--inspector-width);
    min-height: 0;
  }

  @container (max-width: 1240px) {
    .panes {
      grid-template-columns: var(--parts-width-narrow) minmax(0, 1fr) var(--inspector-width-narrow);
    }
  }

  @container (min-width: 1700px) {
    .panes {
      grid-template-columns: var(--parts-width-wide) minmax(0, 1fr) var(--inspector-width-wide);
    }
  }
</style>

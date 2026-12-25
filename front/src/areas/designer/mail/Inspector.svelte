<script lang="ts">
  import { setContext } from 'svelte';

  import { MAIL } from '../lib/route.ts';
  import { t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Icon from '../ui/Icon.svelte';
  import MenuButton from '../ui/MenuButton.svelte';
  import { refuseWith } from '../ui/refusal.ts';
  import Segmented from '../ui/Segmented.svelte';
  import { type Selection, fixed, lookOf, movesOf, roleOf, sectionName, settle } from './document.ts';
  import type { Editor } from './editor.svelte.ts';
  import InspectPage from './InspectPage.svelte';
  import InspectPart from './InspectPart.svelte';
  import InspectSection from './InspectSection.svelte';
  import './inspector.css';
  import { KINDS } from './kinds.ts';
  import type { Section } from './model.ts';

  let {
    editor,
    onsavesection,
    onsavedesign,
    onfollow,
    onopendesign,
    onheader,
  }: {
    editor: Editor;
    onsavesection: (name: string, section: Section) => void;
    onsavedesign: (name: string) => Promise<boolean>;
    onfollow: (design: string | null) => Promise<boolean>;
    onopendesign: (id: string) => void;
    onheader: () => void;
  } = $props();

  const chosen = $derived(JSON.stringify(editor.selection));

  // The same fields stand there for the next part that is chosen, so they are told that it is another.
  setContext('chosen', () => chosen);

  refuseWith((act, more) => editor.attempt(act, more ? 'more' : 'grey'));

  const doc = $derived(editor.doc);

  const design = $derived(doc.kind === 'design');

  const near = $derived(editor.selection.layer === 'page' ? settle(doc, editor.lastPicked) : editor.selection);

  const layer = $derived(editor.selection.layer);

  const found = $derived(editor.found);

  const part = $derived(layer === 'part' ? found?.part : undefined);

  const section = $derived(editor.section);

  const role = $derived(section ? roleOf(doc, section.id) : 'body');

  const locked = $derived(section ? fixed(doc, section.id) : false);

  const moves = $derived(movesOf(doc, editor.selection));

  const layers = $derived([
    { value: 'part', label: found && near.layer !== 'page' && near.part !== undefined ? KINDS[found.part.type].name : t('Part'), disabled: near.layer === 'page' || near.part === undefined },
    { value: 'section', label: section ? sectionName(doc, section.id) : t('Section'), disabled: near.layer === 'page' },
    { value: 'page', label: design ? t('The design') : t('The email') },
  ] as const);

  function show(wanted: Selection['layer']) {
    if (wanted === 'page' || near.layer === 'page') editor.select({ layer: 'page' });
    else if (wanted === 'section') editor.select({ ...near, layer: 'section' });
    else if (near.part !== undefined) editor.select({ layer: 'part', section: near.section, part: near.part });
  }
</script>

<aside class="inspector" aria-label={t('Properties')}>
  <div class="head">
    <Segmented large label={t('What you change')} options={layers} value={layer} onchange={show} />
    {#if layer !== 'page' && !locked}
      <div class="button-row">
        {#if moves.length > 0}
          <MenuButton label={t('Move')} words={t('Move')} options={moves.map((move) => ({ value: move.key, label: move.words }))} onchange={(key) => {
            const move = moves.find((each) => each.key === key);

            if (move) editor.change(move.apply(doc));
          }} />
        {/if}
        {#if part ? part.type !== 'footer' : role === 'body'}<Button size="small" onclick={() => editor.duplicate()}>{t('Duplicate')}</Button>{/if}
        {#if part ? part.type !== 'footer' : role !== 'footer'}<Button size="small" onclick={() => editor.remove()}>{t('Remove')}</Button>{/if}
      </div>
    {/if}
  </div>

  <div class="scroll-pane">
    {#if layer !== 'page' && section && locked && role !== 'body'}
      <section class="group">
        <div class="pictured-row locked">
          <Icon name="lock" />
          <div class="about">
            <b>{t(`The ${role} belongs to the ${doc.kind === 'email' && doc.design ? 'design' : 'brand'}`)}</b>
            <span>
              {#if doc.kind === 'email' && doc.design}
                {t('It looks the same in every email with the design {design}. Change it there, and the emails follow.', { design: doc.design.name })}
              {:else}
                {t("An empty page gets the brand's footer, with the sender and a link to unsubscribe.")}
              {/if}
            </span>
          </div>
        </div>
        {#if doc.kind === 'email' && doc.design}
          {const follows = $derived(doc.design.id)}
          <Button icon="brush" size="small" onclick={() => onopendesign(follows)}>{t('Change the design')}</Button>
        {:else}
          <Button icon="palette" size="small" href={MAIL.brand}>{t('Open Brand')}</Button>
        {/if}
      </section>
    {:else if part && section}
      <InspectPart {editor} {part} look={lookOf(doc).page} wordy={!design || (part.type === 'image' && role !== 'body')} />
    {:else if layer === 'section' && section}
      <InspectSection {editor} {section} look={lookOf(doc)} {role} onsave={onsavesection} />
    {:else}
      <InspectPage {editor} {onsavedesign} {onfollow} {onopendesign} {onheader} />
    {/if}
  </div>
</aside>

<style>
  .inspector {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-left: var(--line) solid var(--border);
    background: var(--bg-surface);
  }

  .head {
    display: grid;
    flex: none;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-3) var(--space-2h);
  }

  .locked {
    margin-bottom: var(--space-3);
    padding: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--bg-subtle);
    color: var(--text-tertiary);
  }
</style>

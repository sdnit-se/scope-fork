<script lang="ts">
  import { t } from '../lib/text.ts';
  import Icon from '../ui/Icon.svelte';
  import type { IconName } from '../ui/icons.ts';
  import Segmented from '../ui/Segmented.svelte';
  import type { Fresh } from './editor.svelte.ts';
  import { KINDS, PART_TYPES } from './kinds.ts';
  import type { Brand, Look, PartType, SavedSection } from './model.ts';
  import Thumb from './Thumb.svelte';

  let {
    look,
    design,
    brand,
    saved,
    oncarry,
    onadd,
    onforget,
    said,
  }: {
    look: Look;
    design: boolean;
    brand: Brand;
    saved: readonly SavedSection[];
    oncarry: (event: PointerEvent, what: Fresh, label: string, icon: IconName) => void;
    onadd: (what: Fresh) => void;
    onforget: (saved: SavedSection) => void;
    said: string | undefined;
  } = $props();

  let tab = $state<'parts' | 'sections'>('parts');

  const offered = (type: PartType) => type !== 'footer' && (KINDS[type].group !== 'design' || design);

  const GROUPS = $derived({ basic: t('Basics'), brand: t("{name}'s own", { name: brand.name }), design: t("The design's own") });

  const groups = $derived(
    (['basic', 'brand', 'design'] as const).flatMap((group) => {
      const parts = PART_TYPES.filter((type) => KINDS[type].group === group && offered(type));

      return parts.length > 0 ? [{ group, parts }] : [];
    }),
  );

  const LAYOUTS = [
    { ratio: [1], name: t('One column') },
    { ratio: [1, 1], name: t('Two equal') },
    { ratio: [1, 2], name: t('Narrow and wide') },
    { ratio: [2, 1], name: t('Wide and narrow') },
    { ratio: [1, 1, 1], name: t('Three') },
    { ratio: [1, 1, 1, 1], name: t('Four') },
  ] as const;

  let room = $state(0);
</script>

<aside class="parts" aria-label={t('Parts and sections')}>
  <div class="tabs">
    <Segmented
      label={t('What you add')}
      options={[
        { value: 'parts', label: t('Parts') },
        { value: 'sections', label: t('Sections') },
      ]}
      value={tab}
      onchange={(next) => (tab = next)}
    />
  </div>
  <div class="scroll-pane scroll" bind:clientWidth={room}>
    {#if tab === 'parts'}
      {#each groups as { group, parts } (group)}
        <h3>{GROUPS[group]}</h3>
        <div class="tiles">
          {#each parts as type (type)}
            {const what = $derived({ kind: 'part', type } as const)}
            {const part = $derived(KINDS[type])}
            <button type="button" class="tile" onpointerdown={(event) => oncarry(event, what, part.name, part.icon)} onclick={() => onadd(what)}>
              <Icon name={part.icon} />
              <span>{part.name}</span>
            </button>
          {/each}
        </div>
      {/each}
      <p class="hint" aria-live="polite">{said ?? t('Drag a part to the email, or click to put it last. Drop it beside another to make columns.')}</p>
    {:else}
      <h3>{t('Empty sections')}</h3>
      <div class="layouts">
        {#each LAYOUTS as layout (layout.name)}
          {const what = $derived({ kind: 'layout', ratio: layout.ratio } as const)}
          <button type="button" class="layout" onpointerdown={(event) => oncarry(event, what, t('Empty section'), 'layout-columns')} onclick={() => onadd(what)}>
            <span class="columns">{#each layout.ratio as share, at (at)}<span style:flex={share}></span>{/each}</span>
            <span>{layout.name}</span>
          </button>
        {/each}
      </div>
      <h3>{t('Saved sections')}</h3>
      {#each saved as one (one.id)}
        {const what = $derived({ kind: 'saved', saved: one } as const)}
        <div class="boxed saved">
          <button type="button" class="take" aria-label={t('Add the section {name}', { name: one.name })} onpointerdown={(event) => oncarry(event, what, one.name, 'bookmark')} onclick={() => onadd(what)}>
            {#if room > 0}<Thumb {look} body={[one.content]} {brand} width={Math.max(80, room - 50)} height={150} whole bare />{/if}
          </button>
          <div class="name">
            <span class="one-line">{one.name}</span>
            <button type="button" class="forget" onclick={() => onforget(one)}>{t('Remove')}</button>
          </div>
        </div>
      {:else}
        <p class="hint">{t('None yet. Select a section in the email and choose Save section, and it is here next time.')}</p>
      {/each}
      <p class="hint">{t('Drag a section to the email, or click to put it last.')}</p>
    {/if}
  </div>
</aside>

<style>
  .parts {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-right: var(--line) solid var(--border);
    background: var(--bg-subtle);
    container-type: inline-size;
  }

  .tabs {
    display: grid;
    flex: none;
    padding: var(--space-3) var(--space-3) 0;
  }

  .scroll {
    padding: 0 var(--space-3) var(--space-4);
  }

  h3 {
    margin: var(--space-4) 0 var(--space-2);
    color: var(--text-tertiary);
    font-size: var(--text-xs);
    font-weight: var(--weight-medium);
  }

  .tiles {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-1h);
  }

  .tile {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--tile-height);
    padding: 0 var(--space-2h);
    overflow: hidden;
    border: var(--line) solid var(--border);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text);
    font: inherit;
    font-size: var(--text-sm);
    white-space: nowrap;
    cursor: grab;
    touch-action: none;
    transition:
      border-color var(--fast) var(--ease),
      box-shadow var(--fast) var(--ease);
  }

  .tile :global(.icon) {
    color: var(--text-tertiary);
  }

  .tile:hover {
    border-color: var(--border-strong);
    box-shadow: var(--shadow-sm);
  }

  .tile:hover :global(.icon) {
    color: var(--accent-text);
  }

  .tile:focus-visible,
  .layout:focus-visible,
  .take:focus-visible {
    border-radius: var(--radius-md);
  }

  .hint {
    margin-top: var(--space-4);
    line-height: 1.5;
  }

  .layouts {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--space-2) var(--space-1h);
  }

  .layout {
    display: grid;
    gap: var(--space-1);
    padding: 0;
    border: 0;
    background: none;
    color: var(--text-secondary);
    font: inherit;
    font-size: var(--text-2xs);
    text-align: center;
    cursor: grab;
    touch-action: none;
  }

  .columns {
    display: flex;
    gap: var(--space-half);
    height: var(--tile-height);
    padding: var(--space-1h);
    border: var(--line) solid var(--border);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
  }

  .columns span {
    border-radius: var(--space-half);
    background: var(--border-strong);
  }

  .layout:hover .columns {
    border-color: var(--border-strong);
  }

  .layout:hover .columns span {
    background: var(--accent);
  }

  .saved {
    margin-bottom: var(--space-2);
  }

  .take {
    display: block;
    padding: 0;
    border: 0;
    background: none;
    cursor: grab;
    touch-action: none;
  }

  .name {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-top: var(--space-2);
    font-size: var(--text-sm);
  }

  .forget {
    flex: none;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text-secondary);
    font: inherit;
    font-size: var(--text-xs);
    cursor: pointer;
  }

  .forget:hover {
    color: var(--danger);
    text-decoration: underline;
  }

  @container (max-width: 220px) {
    .tiles {
      grid-template-columns: 1fr;
    }

    .layouts {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>

<script lang="ts">
  import { getContext } from 'svelte';

  import { t } from '../lib/text.ts';
  import Icon from '../ui/Icon.svelte';
  import Popover from '../ui/Popover.svelte';
  import { colour, colourIn, colourName } from './look.ts';
  import { BRAND_COLOURS, type Brand, type Colour } from './model.ts';

  const id = $props.id();

  let { label, value, brand, onchange, onclear }: { label: string; value: Colour | null | undefined; brand: Brand; onchange: (value: Colour) => void; onclear?: (() => void) | undefined } = $props();

  let popover = $state<Popover>();

  const shown = $derived(colour(value, brand));

  const free = $derived(/^#[0-9a-f]{6}$/i.test(shown) ? shown : '#ffffff');

  let wrong = $state(false);

  let open = $state(false);

  const chosen = getContext<() => string>('chosen');

  $effect(() => {
    chosen();
    wrong = false;
  });

  /** Whatever is chosen takes the place of a code that was none. */
  function choose(next: Colour) {
    wrong = false;
    onchange(next);
  }

  function typed(text: string) {
    const hex = colourIn(text, true);

    if (hex !== undefined) onchange(hex);

    wrong = false;
  }

  function left(text: string) {
    const hex = colourIn(text);

    if (hex !== undefined && hex !== value) onchange(hex);

    wrong = text.trim() !== '' && hex === undefined;
  }
</script>

<div class="prop">
  <span class="prop-label">{label}</span>
  <div class="prop-control">
    <button type="button" class="current" aria-label="{label}: {colourName(value, brand)}" onclick={(event) => {
        open = true;
        popover?.toggle(event.currentTarget);
      }}>
      <span class={['swatch', { empty: shown === '' }]} style:background-color={shown === '' ? undefined : shown}></span>
      <span class="one-line">{colourName(value, brand)}</span>
    </button>
  </div>
</div>

<!-- Whoever presses elsewhere closes the box as they leave the code, so it is said where they still see it. -->
{#if wrong && !open}{@render refusal()}{/if}

{#snippet refusal()}
  <p class="refusal" id="{id}-wrong" role="alert">{t('That is not a colour, so the previous one stays. Write its code, for example #24121a.')}</p>
{/snippet}

<Popover bind:this={popover} label={label} onclose={() => (open = false)} end>
  {#snippet children(close)}
    <div class="colours">
      <div class="menu-heading">{t('Brand colours')}</div>
      <div class="row">
        {#each BRAND_COLOURS as one (one.id)}
          <button
            type="button"
            class="pick"
            aria-label={one.name}
            title={one.name}
            aria-pressed={value === `@${one.id}`}
            style:background-color={brand.colors[one.id]}
            onclick={() => {
              choose(`@${one.id}`);
              close();
            }}
          ></button>
        {/each}
        <button
          type="button"
          class="pick"
          aria-label={t('White')}
          title={t('White')}
          aria-pressed={value === '#ffffff'}
          style:background-color="#ffffff"
          onclick={() => {
            choose('#ffffff');
            close();
          }}
        ></button>
      </div>
      <div class="menu-heading">{t('Own colour')}</div>
      <div class="row">
        <label class="pick colour-well" style:background-color={free} title={t('Choose freely')}>
          <input type="color" aria-label={t('Choose your own colour')} value={free} oninput={(event) => choose(event.currentTarget.value)} />
        </label>
        <input class="field" aria-label={t("The colour's code")} value={value === undefined || value === null || value.startsWith('@') ? '' : value} placeholder="#24121a" spellcheck="false" aria-invalid={wrong} aria-describedby={wrong ? `${id}-wrong` : undefined} oninput={(event) => typed(event.currentTarget.value)} onchange={(event) => left(event.currentTarget.value)} />
      </div>
      {#if wrong}{@render refusal()}{/if}
      {#if onclear}
        <button
          type="button"
          class="menu-line"
          onclick={() => {
            wrong = false;
            onclear();
            close();
          }}
        >
          <Icon name="x" size="sm" /> {t('No colour')}
        </button>
      {/if}
    </div>
  {/snippet}
</Popover>

<style>
  .current {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    height: var(--control-height-sm);
    padding: 0 var(--space-2) 0 var(--space-1);
    border: var(--line) solid var(--border-strong);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }

  .current:hover {
    border-color: var(--text-tertiary);
  }

  .current:focus-visible {
    border-radius: var(--radius-md);
  }

  .empty {
    background: linear-gradient(135deg, transparent 46%, var(--danger) 46% 54%, transparent 54%);
  }

  .colours {
    width: var(--colours-width);
  }

  .row {
    display: flex;
    gap: var(--space-1h);
    padding: var(--space-half) var(--space-2) var(--space-2);
  }

  .refusal {
    margin: 0;
    padding: 0 var(--space-2) var(--space-2);
  }

  .pick {
    position: relative;
    flex: none;
    width: var(--swatch-lg);
    height: var(--swatch-lg);
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: var(--radius-md);
    box-shadow: inset 0 0 0 var(--line) var(--swatch-edge);
    cursor: pointer;
  }

  .pick[aria-pressed='true'] {
    box-shadow:
      0 0 0 var(--line-accent) var(--bg-surface),
      0 0 0 var(--space-1) var(--accent);
  }

  .row .field {
    min-height: var(--swatch-lg);
    padding: 0 var(--space-2);
    font-size: var(--text-sm);
  }
</style>

<script lang="ts">
  import { t } from '../lib/text.ts';
  import Icon from './Icon.svelte';
  import IconButton from './IconButton.svelte';

  let {
    label,
    placeholder,
    value,
    oninput,
    onclear,
  }: { label: string; placeholder: string; value: string; oninput: (text: string) => void; onclear: () => void } = $props();

  let input = $state<HTMLInputElement | null>(null);

  const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

  function shortcut(event: KeyboardEvent) {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || typing(event.target)) return;

    event.preventDefault();
    input?.focus();
  }

  function clear() {
    onclear();
    input?.focus();
  }
</script>

<svelte:document onkeydown={shortcut} />

<div class="search">
  <Icon name="search" />
  <input type="search" aria-label={label} {placeholder} autocomplete="off" {value} bind:this={input} oninput={(event) => oninput(event.currentTarget.value)} />
  {#if value === ''}
    <kbd aria-hidden="true">/</kbd>
  {:else}
    <span class="clear"><IconButton icon="x" label={t('Clear the search field')} onclick={clear} /></span>
  {/if}
</div>

<style>
  .search {
    position: relative;
    display: inline-flex;
    align-items: center;
    width: var(--search-width);
    max-width: 100%;
  }

  .search > :global(.icon) {
    position: absolute;
    left: var(--space-2h);
    color: var(--text-tertiary);
    pointer-events: none;
  }

  input {
    width: 100%;
    height: var(--control-height);
    padding: 0 var(--space-6);
    border: var(--line) solid var(--border-strong);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text);
    font: inherit;
    text-overflow: ellipsis;
    transition:
      border-color var(--fast) var(--ease),
      box-shadow var(--fast) var(--ease);
  }

  input::placeholder {
    color: var(--text-tertiary);
  }

  input::-webkit-search-cancel-button {
    display: none;
  }

  input:hover {
    border-color: var(--text-tertiary);
  }

  input:focus {
    border-color: var(--accent);
    border-radius: var(--radius-md);
    outline: none;
    box-shadow: 0 0 0 var(--ring) var(--accent-subtle);
  }

  kbd {
    position: absolute;
    right: var(--space-2);
    padding: var(--line) var(--space-1h);
    border: var(--line) solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--bg-subtle);
    color: var(--text-tertiary);
    font: var(--text-xs) / 1.4 var(--font);
    pointer-events: none;
  }

  .clear {
    position: absolute;
    right: 0;
    display: inline-flex;
  }

  @container (max-width: 900px) {
    .search {
      width: 100%;
    }
  }
</style>

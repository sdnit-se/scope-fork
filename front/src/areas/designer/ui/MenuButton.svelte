<script lang="ts" generics="Value extends string">
  import Icon from './Icon.svelte';
  import type { IconName } from './icons.ts';
  import Menu from './Menu.svelte';

  let { label, options, value, onchange, icon, words }: {
    label: string;
    options: readonly { value: Value; label: string }[];
    value?: Value;
    onchange: (value: Value) => void;
    icon?: IconName;
    words?: string;
  } = $props();

  const id = $props.id();

  const entries = $derived(options.map((option) => ({ key: option.value, words: option.label })));

  let open = $state(false);

  let at = $state(0);

  let menu = $state<{ keydown: (event: KeyboardEvent) => void }>();

  function toggle(button?: HTMLButtonElement) {
    button?.focus();
    at = Math.max(0, options.findIndex((option) => option.value === value));
    open = !open;
  }

  function settle(entry?: { key: Value }) {
    open = false;

    if (entry && entry.key !== value) onchange(entry.key);
  }

  function keydown(event: KeyboardEvent) {
    if (open) menu?.keydown(event);
    else if (event.key === 'ArrowDown') {
      event.preventDefault();
      toggle();
    }
  }
</script>

<span class="choice">
  <button type="button" role="combobox" title={label} aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} aria-activedescendant={open ? `${id}-${entries[at]?.key}` : undefined} onclick={(event) => toggle(event.currentTarget)} onkeydown={keydown} onblur={() => (open = false)}>
    {#if icon}<Icon name={icon} size="sm" />{/if}
    <span class="one-line">{words ?? entries.find((entry) => entry.key === value)?.words}</span>
    <span class="caret"><Icon name="chevron-down" size="sm" /></span>
  </button>
  {#if open}<Menu bind:this={menu} {id} {label} {entries} bind:at {settle} />{/if}
</span>

<style>
  .choice {
    position: relative;
    display: inline-flex;
    min-width: 0;
    max-width: 100%;
  }

  button {
    display: inline-flex;
    align-items: center;
    min-width: 0;
    gap: var(--space-1h);
    height: var(--control-height);
    padding: 0 var(--space-2) 0 var(--space-3);
    border: var(--line) solid var(--border-strong);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    cursor: pointer;
  }

  .caret {
    display: inline-flex;
    color: var(--text-tertiary);
  }
</style>

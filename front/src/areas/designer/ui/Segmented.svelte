<script lang="ts" generics="Value extends string | number">
  import Icon from './Icon.svelte';
  import type { IconName } from './icons.ts';

  let {
    label,
    options,
    value,
    onchange,
    large = false,
    fill = false,
  }: {
    label: string;
    options: readonly { value: Value; label: string; icon?: IconName; disabled?: boolean }[];
    value: Value;
    onchange: (value: Value) => void;
    large?: boolean;
    fill?: boolean;
  } = $props();
</script>

<div class={['segmented', { large, fill }]} role="group" aria-label={label}>
  {#each options as option (option.value)}
    <button type="button" disabled={option.disabled} aria-pressed={option.value === value} onclick={() => onchange(option.value)}>
      {#if option.icon}<Icon name={option.icon} size="sm" />{/if}
      <span>{option.label}</span>
    </button>
  {/each}
</div>

<style>
  .segmented {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    padding: var(--space-half);
    border-radius: var(--radius-md);
    background: var(--bg-pressed);
  }

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1h);
    height: var(--segment-height);
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text-secondary);
    font: inherit;
    font-size: var(--text-xs);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    cursor: pointer;
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  button:hover {
    color: var(--text);
  }

  button:disabled {
    color: var(--text-tertiary);
    opacity: 0.6;
    cursor: default;
  }

  button[aria-pressed='true'] {
    background: var(--bg-surface);
    box-shadow: var(--shadow-sm);
    color: var(--text);
  }

  .large button {
    height: var(--control-height-sm);
    padding: 0 var(--space-3);
    font-size: var(--text-sm);
  }

  .fill {
    flex: 1;
    min-width: 0;
  }

  .fill button {
    padding: 0 var(--space-half);
  }

  .fill span {
    overflow: visible;
  }
</style>

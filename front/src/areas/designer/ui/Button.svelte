<script lang="ts">
  import type { Snippet } from 'svelte';

  import Icon from './Icon.svelte';
  import type { IconName } from './icons.ts';

  let {
    children,
    href,
    newTab = false,
    external = false,
    variant = 'default',
    size = 'default',
    icon,
    disabled = false,
    submit = false,
    onclick,
  }: {
    children: Snippet;
    href?: string;
    newTab?: boolean;
    external?: boolean;
    variant?: 'default' | 'primary' | 'ghost';
    size?: 'small' | 'default' | 'large';
    icon?: IconName;
    disabled?: boolean;
    submit?: boolean;
    onclick?: (event: MouseEvent) => void;
  } = $props();
</script>

{#snippet content()}
  {#if icon}<Icon name={icon} />{/if}
  {@render children()}
  {#if external}<Icon name="external-link" size="sm" />{/if}
{/snippet}

{#if href !== undefined}
  <a class="button {variant} {size}" {href} target={newTab ? '_blank' : undefined} rel={newTab ? 'noopener' : undefined} {onclick}>{@render content()}</a>
{:else}
  <button class="button {variant} {size}" type={submit ? 'submit' : 'button'} {disabled} {onclick}>{@render content()}</button>
{/if}

<style>
  .button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1h);
    height: var(--control-height);
    padding: 0 var(--space-3);
    border: var(--line) solid var(--border-strong);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    box-shadow: var(--shadow-sm);
    color: var(--text);
    font: inherit;
    font-weight: var(--weight-medium);
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    transition:
      background var(--fast) var(--ease),
      border-color var(--fast) var(--ease);
  }

  .button:hover {
    border-color: var(--text-tertiary);
    background: var(--bg-subtle);
  }

  .button:active {
    background: var(--bg-pressed);
  }

  .button:focus-visible {
    border-radius: var(--radius-md);
  }

  .primary {
    border-color: transparent;
    background: var(--accent);
    color: var(--text-on-accent);
  }

  .primary:hover,
  .primary:active {
    border-color: transparent;
    background: var(--accent-hover);
  }

  .ghost {
    border-color: transparent;
    background: none;
    box-shadow: none;
    color: var(--text-secondary);
  }

  .ghost:hover {
    border-color: transparent;
    background: var(--bg-hover);
    color: var(--text);
  }

  .small {
    height: var(--control-height-sm);
  }

  .large {
    height: var(--control-height-lg);
    padding: 0 var(--space-4);
  }

  .button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
</style>

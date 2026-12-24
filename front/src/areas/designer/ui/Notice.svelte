<script lang="ts">
  import type { Snippet } from 'svelte';

  import Icon from './Icon.svelte';
  import type { IconName } from './icons.ts';

  let {
    children,
    action,
    tone = 'warning',
    icon = 'alert-triangle',
    flush = false,
  }: { children: Snippet; action?: Snippet; tone?: 'warning' | 'danger' | 'success'; icon?: IconName; flush?: boolean } = $props();
</script>

<div class={['notice', tone, { flush }]}>
  <Icon name={icon} />
  <span class="words" role="alert">{@render children()}</span>
  {#if action}<span class="action">{@render action()}</span>{/if}
</div>

<style>
  .notice {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border: var(--line) solid var(--border);
    border-radius: var(--radius-md);
    background: var(--warning-subtle);
    color: var(--text);
    font-size: var(--text-sm);
  }

  .flush {
    padding: var(--space-3) var(--space-4);
    border: 0;
    border-radius: 0;
  }

  .notice > :global(.icon) {
    color: var(--warning);
  }

  .danger {
    background: var(--danger-subtle);
  }

  .danger > :global(.icon) {
    color: var(--danger);
  }

  .success {
    background: var(--success-subtle);
  }

  .success > :global(.icon) {
    color: var(--success);
  }

  .words {
    min-width: 0;
  }

  .action {
    flex: none;
    margin-left: auto;
  }
</style>

<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children, tone = 'neutral' }: { children: Snippet; tone?: 'neutral' | 'accent' | 'success' | 'warning' } = $props();
</script>

<span class="badge {tone}">{@render children()}</span>

<style>
  .badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1h);
    height: var(--badge-height);
    padding: 0 var(--space-2);
    border-radius: var(--radius-full);
    background: var(--bg-pressed);
    color: var(--text-secondary);
    font-size: var(--text-xs);
    font-weight: var(--weight-medium);
    white-space: nowrap;
  }

  .badge::before {
    width: var(--dot);
    height: var(--dot);
    border-radius: var(--radius-full);
    background: currentColor;
    opacity: 0.8;
    content: '';
  }

  .accent {
    background: var(--accent-subtle);
    color: var(--accent-text);
  }

  .success {
    background: var(--success-subtle);
    color: var(--success);
  }

  .warning {
    background: var(--warning-subtle);
    color: var(--warning);
  }
</style>

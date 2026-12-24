<script lang="ts">
  import type { Snippet } from 'svelte';

  let { title, count, children }: { title: string; count: number; children: Snippet } = $props();

  const id = $props.id();
</script>

<section aria-labelledby={id}>
  <header class="head">
    <h2 {id}>{title}</h2>
    <span class="count">{count}</span>
  </header>
  {@render children()}
</section>

<style>
  .head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--list-row-height);
    padding: 0 var(--space-2) 0 var(--space-4);
    border-bottom: var(--line) solid var(--border);
  }

  h2 {
    margin: 0;
    font-size: var(--text-md);
    font-weight: var(--weight-semibold);
  }

  .count {
    color: var(--text-tertiary);
    font-variant-numeric: tabular-nums;
  }
</style>

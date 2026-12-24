<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

<div class="viewbar">
  {@render children()}
</div>

<style>
  .viewbar {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-4);
    height: var(--viewbar-height);
    padding: 0 var(--space-5);
    border-bottom: var(--line) solid var(--border);
  }

  @container (max-width: 900px) {
    .viewbar {
      flex-wrap: wrap;
      gap: 0 var(--space-4);
      height: auto;
      padding: 0 var(--space-4);
    }
  }
</style>

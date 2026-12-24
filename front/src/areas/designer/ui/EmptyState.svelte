<script lang="ts">
  import type { Snippet } from 'svelte';

  import Icon from './Icon.svelte';
  import type { IconName } from './icons.ts';

  let {
    icon,
    title,
    level = 2,
    children,
    action,
  }: { icon: IconName; title: string; level?: 1 | 2; children?: Snippet; action?: Snippet } = $props();
</script>

<div class="empty">
  <div class="art"><Icon name={icon} size="lg" /></div>
  <svelte:element this={`h${level}`} class="title">{title}</svelte:element>
  {#if children}<p>{@render children()}</p>{/if}
  {@render action?.()}
</div>

<style>
  .empty {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    padding: var(--space-7) var(--space-5);
    text-align: center;
  }

  .art {
    display: grid;
    place-items: center;
    width: var(--art);
    height: var(--art);
    border-radius: var(--radius-lg);
    background: var(--accent-subtle);
    color: var(--accent);
  }

  .title {
    margin: 0;
    font-size: var(--text-lg);
    font-weight: var(--weight-semibold);
  }

  p {
    max-width: var(--measure-narrow);
    margin: 0;
    color: var(--text-secondary);
  }
</style>

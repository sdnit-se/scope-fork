<script lang="ts">
  import Avatar from './Avatar.svelte';
  import Badge from './Badge.svelte';

  type Item = {
    id: string;
    title: string;
    avatar: string;
    meta: string | undefined;
    badge: string | undefined;
    under: string | undefined;
  };

  let { items }: { items: readonly Item[] } = $props();
</script>

<ul class="items">
  {#each items as item (item.id)}
    <li>
      <Avatar name={item.avatar} />
      <span class="title">{item.title}</span>
      {#if item.meta !== undefined}<span class="meta">{item.meta}</span>{/if}
      {#if item.badge !== undefined || item.under !== undefined}
        <span class="under">{#if item.badge !== undefined}<Badge tone="success">{item.badge}</Badge>{/if} {item.under}</span>
      {/if}
    </li>
  {/each}
</ul>

<style>
  .items {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) fit-content(45%);
    align-items: center;
    gap: var(--space-half) var(--space-3);
    min-height: var(--list-row-height);
    padding: var(--space-1h) var(--space-4);
    border-bottom: var(--line) solid var(--border);
  }

  li:last-child {
    border-bottom: 0;
  }

  .title,
  .meta,
  .under {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .title {
    font-weight: var(--weight-medium);
  }

  .meta,
  .under {
    color: var(--text-secondary);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }

  .under {
    display: flex;
    grid-area: 2 / 2 / auto / -1;
    align-items: center;
    gap: var(--space-2);
  }
</style>

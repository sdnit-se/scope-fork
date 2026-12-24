<script lang="ts" generics="Entry extends { key: string; words: string }">
  let { id, label, entries, at = $bindable(), settle }: {
    id: string;
    label: string;
    entries: readonly Entry[];
    at: number;
    settle: (entry?: Entry) => void;
  } = $props();

  export function keydown(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];

    if (step === undefined && event.key !== 'Enter' && event.key !== 'Escape') return;

    event.preventDefault();
    event.stopPropagation();

    if (step !== undefined && entries.length > 0) at = (at + step + entries.length) % entries.length;

    if (event.key === 'Enter') settle(entries[at]);

    if (event.key === 'Escape') settle();
  }

  function staysInSight(menu: HTMLElement) {
    if (entries.length > 0) menu.scrollIntoView({ block: 'nearest' });

    if (at >= 0) menu.querySelector('.at')?.scrollIntoView({ block: 'nearest' });
  }
</script>

<div class="menu" {id} role="listbox" aria-label={label} {@attach staysInSight}>
  {#each entries as entry, index (entry.key)}
    <button type="button" role="option" id="{id}-{entry.key}" tabindex="-1" class={{ at: index === at }} aria-selected={index === at} onmousedown={(event) => event.preventDefault()} onclick={() => settle(entry)}>
      {entry.words}
    </button>
  {/each}
</div>

<style>
  .menu {
    position: absolute;
    z-index: 5;
    top: calc(100% + var(--space-1));
    left: 0;
    min-width: var(--column-xl);
    max-height: var(--menu-height);
    overflow-y: auto;
    padding: var(--space-1);
    border: var(--line) solid var(--border-strong);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    box-shadow: var(--shadow-md);
  }

  button {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    height: var(--property-height);
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text);
    font: inherit;
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
  }

  .at,
  button:hover {
    background: var(--bg-hover);
  }
</style>

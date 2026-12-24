<script lang="ts" generics="Value extends string">
  let {
    label,
    tabs,
    value,
    panel,
    onchange,
  }: {
    label: string;
    tabs: readonly { value: Value; label: string }[];
    value: Value;
    panel: string;
    onchange: (value: Value) => void;
  } = $props();

  function step(key: string, at: number, count: number): number {
    if (key === 'ArrowRight') return (at + 1) % count;

    if (key === 'ArrowLeft') return (at - 1 + count) % count;

    if (key === 'Home') return 0;

    return key === 'End' ? count - 1 : at;
  }

  function move(event: KeyboardEvent, at: number) {
    const to = tabs[step(event.key, at, tabs.length)];

    if (to === undefined || to === tabs[at]) return;

    event.preventDefault();
    onchange(to.value);
    document.getElementById(`${panel}-${to.value}`)?.focus();
  }
</script>

<div class="tabs" role="tablist" aria-label={label}>
  {#each tabs as tab, at (tab.value)}
    {const selected = $derived(tab.value === value)}
    <button
      class="tab"
      type="button"
      role="tab"
      id="{panel}-{tab.value}"
      aria-selected={selected}
      aria-controls={panel}
      tabindex={selected ? 0 : -1}
      onclick={() => onchange(tab.value)}
      onkeydown={(event) => move(event, at)}
    >
      {tab.label}
    </button>
  {/each}
</div>

<style>
  .tabs {
    display: flex;
    align-self: stretch;
    gap: var(--space-1);
  }

  .tab {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: calc(var(--viewbar-height) - var(--line));
    padding: 0 var(--space-3);
    border: 0;
    background: none;
    color: var(--text-secondary);
    font: inherit;
    font-weight: var(--weight-medium);
    white-space: nowrap;
    cursor: pointer;
  }

  .tab:hover,
  .tab[aria-selected='true'] {
    color: var(--text);
  }

  .tab[aria-selected='true']::after {
    position: absolute;
    inset: auto var(--space-3) calc(-1 * var(--line));
    height: var(--line-accent);
    border-radius: var(--line-accent) var(--line-accent) 0 0;
    background: var(--accent);
    content: '';
  }
</style>

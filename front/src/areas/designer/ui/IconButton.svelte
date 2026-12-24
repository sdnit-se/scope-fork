<script lang="ts">
  import Icon from './Icon.svelte';
  import type { IconName } from './icons.ts';

  let { icon, label, onclick }: { icon: IconName; label: string; onclick: (event: MouseEvent) => void } = $props();
</script>

<button class="icon-button" type="button" aria-label={label} title={label} {onclick}><Icon name={icon} /></button>

<style>
  .icon-button {
    display: inline-grid;
    place-items: center;
    width: var(--control-height);
    height: var(--control-height);
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .icon-button:hover {
    background: var(--bg-hover);
    color: var(--text);
  }

  .icon-button:focus-visible {
    border-radius: var(--radius-md);
  }
</style>

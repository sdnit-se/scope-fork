<script lang="ts">
  import { refusal } from './refusal.ts';
  import Switch from './Switch.svelte';

  let { label, on, onchange }: { label: string; on: boolean; onchange: (on: boolean) => void } = $props();

  const refuse = refusal();

  const why = $derived(refuse(() => onchange(!on), false));
</script>

<div class="prop apart">
  <span class="prop-label">{label}</span>
  <Switch {label} {on} {onchange} disabled={why !== undefined} />
</div>
{#if why}<p class="note">{why}</p>{/if}

<style>
  .apart {
    grid-template-columns: minmax(0, 1fr) auto;
  }
</style>

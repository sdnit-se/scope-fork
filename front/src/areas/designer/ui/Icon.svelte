<script lang="ts">
  import { ICONS, type IconName } from './icons.ts';

  let { name, size = 'md' }: { name: IconName; size?: 'sm' | 'md' | 'lg' } = $props();
</script>

<svg class="icon {size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  {#each ICONS[name] as [, { d }] (d)}
    <path {d} />
  {/each}
</svg>

<style>
  .icon {
    flex: none;
    width: var(--icon-md);
    height: var(--icon-md);
    stroke-width: 1.75;
  }

  .sm {
    width: var(--icon-sm);
    height: var(--icon-sm);
  }

  .lg {
    width: var(--icon-lg);
    height: var(--icon-lg);
  }
</style>

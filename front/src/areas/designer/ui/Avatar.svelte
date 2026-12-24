<script lang="ts">
  import { hueOf } from './hue.ts';

  let { name, size = 'sm' }: { name: string; size?: 'sm' | 'md' | 'lg' } = $props();

  const known = $derived(name.trim());

  const hue = $derived(known === '' ? undefined : hueOf(known));

  const initial = $derived(Array.from(known)[0] ?? '?');
</script>

<span
  class="avatar {size}"
  data-initial={initial}
  style:--avatar-bg={hue === undefined ? undefined : `var(--hue-${hue}-bg)`}
  style:--avatar-ink={hue === undefined ? undefined : `var(--hue-${hue}-ink)`}
  aria-hidden="true"
></span>

<style>
  .avatar {
    display: inline-grid;
    flex: none;
    place-items: center;
    width: var(--avatar-sm);
    height: var(--avatar-sm);
    border-radius: var(--radius-full);
    background: var(--avatar-bg, var(--bg-pressed));
    color: var(--avatar-ink, var(--text-tertiary));
    font-size: var(--text-2xs);
    font-weight: var(--weight-semibold);
    line-height: 1;
    text-transform: uppercase;
  }

  .avatar::before {
    content: attr(data-initial);
  }

  .md {
    width: var(--avatar-md);
    height: var(--avatar-md);
    font-size: var(--text-xs);
  }

  .lg {
    width: var(--avatar-lg);
    height: var(--avatar-lg);
    font-size: var(--text-lg);
  }
</style>

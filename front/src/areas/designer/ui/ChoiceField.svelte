<script lang="ts" generics="Value extends string | number">
  import { refusal } from './refusal.ts';
  import Segmented from './Segmented.svelte';

  let { label, options, value, onchange }: { label: string; options: readonly { value: Value; label: string }[]; value: Value; onchange: (value: Value) => void } = $props();

  const refuse = refusal();

  const why = $derived(options.map((option) => (option.value === value ? undefined : refuse(() => onchange(option.value), false))));
</script>

<div class={['prop', { under: options.length > 3 }]}>
  <span class="prop-label">{label}</span>
  <div class="prop-control"><Segmented fill {label} options={options.map((option, at) => ({ ...option, disabled: why[at] !== undefined }))} {value} {onchange} /></div>
</div>
{#if why.some(Boolean)}<p class="note">{why.find(Boolean)}</p>{/if}

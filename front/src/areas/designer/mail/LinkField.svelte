<script lang="ts">
  import LinkInput from './LinkInput.svelte';

  let { label, value, onchange }: { label: string; value: string | null | undefined; onchange: (value: string | null) => void } = $props();

  const id = $props.id();
</script>

<div class="prop link">
  <label class="prop-label" for={id}>{label}</label>
  <div class="prop-control"><LinkInput {id} {value} {onchange} /></div>
</div>

<style>
  .link .prop-control {
    flex-wrap: wrap;
    gap: 0;
  }
</style>

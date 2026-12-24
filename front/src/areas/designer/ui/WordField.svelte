<script lang="ts">
  let { label, value, limit, placeholder = '', onchange }: { label: string; value: string | null | undefined; limit: { max: number }; placeholder?: string; onchange: (value: string) => void } = $props();

  const id = $props.id();
</script>

<div class="prop">
  <label class="prop-label" for={id}>{label}</label>
  <div class="prop-control"><input {id} class="field" value={value ?? ''} {placeholder} maxlength={limit.max} oninput={(event) => onchange(event.currentTarget.value)} /></div>
</div>

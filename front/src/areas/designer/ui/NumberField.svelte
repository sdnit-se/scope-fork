<script lang="ts">
  import { highest, refusal } from './refusal.ts';

  let { label, value, limit, unit = 'px', onchange }: { label: string; value: number; limit: { min: number; max: number }; unit?: string; onchange: (value: number) => void } = $props();

  const id = $props.id();

  const refuse = refusal();

  const top = $derived(highest(limit, value, (one) => refuse(() => onchange(one), true) === undefined));

  const why = $derived(value >= top && top < limit.max ? refuse(() => onchange(top + 1), true) : undefined);

  function set(text: string) {
    const typed = Number(text);

    // The first digit of a number is often less than the least, and goes no further.
    if (text.trim() !== '' && typed >= limit.min) onchange(Math.min(top, Math.round(typed)));
  }
</script>

<div class="prop">
  <label class="prop-label" for={id}>{label}</label>
  <div class="prop-control">
    <input type="range" min={limit.min} max={top} {value} aria-hidden="true" tabindex="-1" oninput={(event) => set(event.currentTarget.value)} onchange={(event) => (event.currentTarget.value = String(value))} />
    <span class="box">
      <input {id} type="number" min={limit.min} max={top} {value} oninput={(event) => set(event.currentTarget.value)} onchange={(event) => (event.currentTarget.value = String(value))} />
      <span class="unit">{unit}</span>
    </span>
  </div>
</div>
{#if why}<p class="note">{why}</p>{/if}

<style>
  input[type='range'] {
    flex: 1;
    min-width: 0;
    height: var(--icon-md);
    margin: 0;
    accent-color: var(--accent);
    cursor: pointer;
  }

  .box {
    display: flex;
    flex: none;
    align-items: center;
    width: var(--number-width);
    height: var(--control-height-sm);
    padding-right: var(--space-1h);
    border: var(--line) solid var(--border-strong);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
  }

  .box:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 var(--ring) var(--accent-subtle);
  }

  .box input {
    width: 100%;
    min-width: 0;
    height: 100%;
    padding: 0 0 0 var(--space-2);
    border: 0;
    outline: 0;
    background: none;
    box-shadow: none;
    color: var(--text);
    font: inherit;
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
    appearance: textfield;
  }

  .box input::-webkit-inner-spin-button {
    appearance: none;
  }

  .unit {
    color: var(--text-tertiary);
    font-size: var(--text-2xs);
  }
</style>

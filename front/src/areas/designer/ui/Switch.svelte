<script lang="ts">
  let { label, on, onchange, disabled = false }: { label: string; on: boolean; onchange: (on: boolean) => void; disabled?: boolean } = $props();
</script>

<button type="button" class="switch" role="switch" aria-checked={on} aria-label={label} {disabled} onclick={() => onchange(!on)}><span></span></button>

<style>
  .switch {
    position: relative;
    flex: none;
    width: var(--switch-width);
    height: var(--switch-height);
    padding: 0;
    border: 0;
    border-radius: var(--radius-full);
    background: var(--border-strong);
    cursor: pointer;
    transition: background var(--fast) var(--ease);
  }

  .switch:focus-visible {
    border-radius: var(--radius-full);
  }

  span {
    position: absolute;
    top: var(--space-half);
    left: var(--space-half);
    width: var(--icon-md);
    height: var(--icon-md);
    border-radius: var(--radius-full);
    background: var(--text-on-accent);
    box-shadow: var(--shadow-sm);
    transition: transform var(--fast) var(--ease);
  }

  .switch:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .switch[aria-checked='true'] {
    background: var(--accent);
  }

  .switch[aria-checked='true'] span {
    transform: translateX(calc(var(--switch-width) - var(--switch-height)));
  }
</style>

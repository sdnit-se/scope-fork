<script lang="ts">
  import { t } from '../lib/text.ts';
  import { limits } from './model.ts';
  import { typedAddress } from './richtext.ts';

  let { id, value, required = false, onchange }: { id: string; value: string | null | undefined; required?: boolean; onchange: (value: string | null) => void } = $props();

  let left = $state(true);

  let typed = $derived(value ?? '');

  const empty = $derived(typed.trim() === '');

  const wrong = $derived(empty ? required : typedAddress(typed) === null);

  function write(text: string) {
    const address = text.trim() === '' ? null : typedAddress(text);

    if (address !== null || (text.trim() === '' && !required)) onchange(address);

    typed = text;
  }
</script>

<input
  {id}
  class="field"
  value={typed}
  placeholder="https://"
  maxlength={limits.LinkUrl.max}
  autocomplete="off"
  spellcheck="false"
  aria-invalid={wrong && left}
  aria-describedby={wrong && left ? `${id}-wrong` : undefined}
  onfocus={() => (left = false)}
  onblur={() => (left = true)}
  oninput={(event) => write(event.currentTarget.value)}
/>
{#if wrong && left}
  <p class="refusal" id="{id}-wrong" role="alert">{empty ? t('An address is needed here, so the previous one stays.') : t('That is not an address, so the previous one stays. Write for example yourcompany.se/book.')}</p>
{/if}

<style>
  .refusal {
    flex-basis: 100%;
    margin: var(--space-1) 0 0;
  }
</style>

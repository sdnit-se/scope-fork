<script lang="ts">
  import { t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Icon from '../ui/Icon.svelte';
  import Popover from '../ui/Popover.svelte';
  import { type Brand, FIELDS, fieldOf } from './model.ts';
  import type { Selected } from './richdom.ts';
  import { typedAddress } from './richtext.ts';
  import { type TextControl, texts } from './RichText.svelte';

  let { part, brand }: { part: string | undefined; brand: Brand } = $props();

  const control = $derived(part === undefined ? undefined : texts.get(part));

  const uid = $props.id();

  let link = $state<Popover>();

  let fields = $state<Popover>();

  let chip = $state<Popover>();

  let linking = $state<{ range: Selected; was: string | null; address: string; refused: boolean }>();

  let chipped = $state<{ control: TextControl; place: number; name: string; fallback: string }>();

  const keep = (event: MouseEvent) => event.preventDefault();

  function askLink(at: Element) {
    if (!control) return;

    const range = control.linkRange();

    linking = { range: { start: range.start, end: range.end }, was: range.url, address: range.url ?? '', refused: false };
    link?.toggle(at);
  }

  function saveLink(close: () => void) {
    if (!control || !linking) return;

    const url = typedAddress(linking.address);

    if (url === null) {
      linking.refused = true;

      return;
    }

    control.setLink(linking.range, url);
    close();
  }

  export function openField(element: Element): void {
    const host = element.closest<HTMLElement>('[data-text]');
    const owner = host?.dataset.text === undefined ? undefined : texts.get(host.dataset.text);
    const place = owner?.fieldAt(element);
    const known = fieldOf(element.getAttribute('data-field') ?? '');

    if (!owner || place === undefined || !known) return;

    chipped = { control: owner, place, name: known.name, fallback: element.getAttribute('data-fallback') ?? '' };
    chip?.toggle(element);
  }
</script>

{#if control}
  <div class="tools" role="toolbar" aria-label={t("The text's format")}>
    {#if control.allows.bold}<button type="button" aria-pressed={control.marks.bold} onmousedown={keep} onclick={() => control.toggle('bold')}><b>{t('Bold')}</b></button>{/if}
    {#if control.allows.italic}<button type="button" aria-pressed={control.marks.italic} onmousedown={keep} onclick={() => control.toggle('italic')}><i>{t('Italic')}</i></button>{/if}
    {#if control.allows.list}<button type="button" aria-pressed={control.marks.list} onmousedown={keep} onclick={() => control.toggleList()}>{t('List')}</button>{/if}
    {#if control.allows.link}<button type="button" aria-pressed={control.marks.link !== null} onmousedown={keep} onclick={(event) => askLink(event.currentTarget)}>{t('Link')}</button>{/if}
    {#if control.allows.field}<button type="button" onmousedown={keep} onclick={(event) => fields?.toggle(event.currentTarget)}>{t('Insert field')}<Icon name="chevron-down" size="sm" /></button>{/if}
  </div>
{/if}

<Popover bind:this={link} label={t('Link')}>
  {#snippet children(close)}
    {#if linking}
      <form
        class="popover-form"
        onsubmit={(event) => {
          event.preventDefault();
          saveLink(close);
        }}
      >
        <label class="form-label" for="{uid}-address">{t("The link's address")}</label>
        <input id="{uid}-address" class="field" bind:value={linking.address} placeholder="https://" autocomplete="off" spellcheck="false" data-focus />
        {#if linking.refused}<p class="refusal" role="alert">{t('Write an address, for example yourcompany.se/book.')}</p>{/if}
        <div class="button-row end">
          {#if linking.was !== null}
            <Button
              variant="ghost"
              size="small"
              onclick={() => {
                if (linking) control?.setLink(linking.range, null);

                close();
              }}>{t('Remove the link')}</Button
            >
          {/if}
          <Button variant="primary" size="small" submit>{linking.was === null ? t('Add link') : t('Save the link')}</Button>
        </div>
      </form>
    {/if}
  {/snippet}
</Popover>

<Popover bind:this={fields} label={t('Insert field')}>
  {#snippet children(close)}
    <div class="menu">
      <div class="menu-heading">{t("Replaced by the recipient's details")}</div>
      {#each FIELDS.filter((field) => field.inText) as field (field.id)}
        {const fallback = $derived(field.fallback(brand))}
        <button
          type="button"
          class="menu-line"
          onclick={() => {
            control?.insertField(field.id, fallback);
            close();
          }}
        >
          <span class="grow">{field.name}</span>
          <span class="hint">{fallback === '' ? t('otherwise nothing') : t('otherwise ”{fallback}”', { fallback })}</span>
        </button>
      {/each}
    </div>
  {/snippet}
</Popover>

<Popover bind:this={chip} label={t('Field')}>
  {#snippet children(close)}
    {#if chipped}
      {const now = $derived(chipped)}
      <div class="popover-form">
        <label class="form-label" for="{uid}-fallback">{t('If {field} is missing, write', { field: now.name.toLowerCase() })}</label>
        <input id="{uid}-fallback" class="field" value={now.fallback} placeholder={t('Nothing')} oninput={(event) => now.control.changeField(now.place, event.currentTarget.value)} />
        <div class="button-row end">
          <Button
            variant="ghost"
            size="small"
            onclick={() => {
              now.control.changeField(now.place, undefined);
              close();
              now.control.focus();
            }}>{t('Remove the field')}</Button
          >
          <Button
            size="small"
            onclick={() => {
              close();
              now.control.focus();
            }}>{t('Done')}</Button
          >
        </div>
      </div>
    {/if}
  {/snippet}
</Popover>

<style>
  .tools {
    display: flex;
    align-items: center;
    gap: var(--space-half);
  }

  .tools button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    height: var(--control-height-sm);
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--text);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    cursor: pointer;
  }

  .tools button:hover {
    background: var(--bg-hover);
  }

  .tools button[aria-pressed='true'] {
    background: var(--accent-subtle);
    color: var(--accent-text);
  }

  .tools button:focus-visible {
    border-radius: var(--radius-md);
  }

  .menu {
    display: grid;
    min-width: var(--colours-width);
  }
</style>

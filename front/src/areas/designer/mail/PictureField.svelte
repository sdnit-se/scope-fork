<script lang="ts">
  import { onDestroy } from 'svelte';

  import { t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Popover from '../ui/Popover.svelte';
  import { type Picture, addPicture, pictureUrl, pictures as offered, prepared } from './store.ts';

  let { label, value, onchange, onclear }: { label: string; value: string | null | undefined; onchange: (picture: Picture) => void; onclear?: (() => void) | undefined } = $props();

  let popover = $state<Popover>();

  let file = $state<HTMLInputElement>();

  let pictures = $state.raw<Picture[]>([]);

  let refused = $state('');

  let busy = $state(false);

  let gone = false;

  onDestroy(() => (gone = true));

  const url = $derived(pictureUrl(value));

  void offered().then((all) => {
    if (all.ok) pictures = all.body;
  });

  async function upload(chosen: File | undefined) {
    if (!chosen) return;

    // Else the same file could not be chosen again.
    if (file) file.value = '';

    [busy, refused] = [true, ''];

    const ready = await prepared(chosen);
    const picture = ready ? await addPicture(ready, chosen.name.replace(/\.[a-z0-9]+$/i, '')) : undefined;

    if (gone) return;

    busy = false;

    if (!picture?.ok) {
      refused = picture ? picture.message : t('The file could not be read as a picture.');

      return;
    }

    pictures = [picture.body, ...pictures.filter((each) => each.id !== picture.body.id)];
    onchange(picture.body);
    popover?.close();
  }
</script>

{#snippet library(close?: () => void)}
  {#if pictures.length > 0}
    <div class="library">
      {#each pictures as picture (picture.id)}
        <button
          type="button"
          class="picture"
          aria-label={picture.name}
          title={picture.name}
          aria-pressed={picture.id === value}
          onclick={() => {
            onchange(picture);
            close?.();
          }}
        >
          <img src={pictureUrl(picture.id)} alt="" loading="lazy" />
        </button>
      {/each}
    </div>
  {/if}
  <Button icon="upload" size="small" disabled={busy} onclick={() => file?.click()}>{busy ? t('Uploading …') : t('Upload from the computer')}</Button>
  {#if refused !== ''}<p class="refusal" role="alert">{refused}</p>{/if}
{/snippet}

<div class="picture-field">
  {#if url !== ''}
    <div class="now">
      <img src={url} alt="" />
      <Button icon="replace" size="small" onclick={(event) => event.currentTarget instanceof Element && popover?.toggle(event.currentTarget)}>{t('Replace picture')}</Button>
      {#if onclear}<Button variant="ghost" size="small" onclick={onclear}>{t('Remove')}</Button>{/if}
    </div>
  {:else}
    {@render library()}
  {/if}
  <input bind:this={file} class="visually-hidden" type="file" accept="image/*" aria-label={t('{label}: upload a picture', { label })} tabindex="-1" onchange={(event) => void upload(event.currentTarget.files?.[0])} />
</div>

<Popover bind:this={popover} {label} end>
  {#snippet children(close)}
    <div class="popover-form choose">{@render library(close)}</div>
  {/snippet}
</Popover>

<style>
  .picture-field {
    display: grid;
    gap: var(--space-2);
    margin-bottom: var(--space-2h);
  }

  .now {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .now img {
    width: var(--picture-now-width);
    height: var(--art);
    border-radius: var(--radius-sm);
    box-shadow: 0 0 0 var(--line) var(--border);
    object-fit: cover;
  }

  .library {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-1h);
  }

  .picture {
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: var(--radius-sm);
    box-shadow: 0 0 0 var(--line) var(--border);
    aspect-ratio: 16 / 10;
    cursor: pointer;
  }

  .picture:hover,
  .picture[aria-pressed='true'] {
    box-shadow: 0 0 0 var(--line-accent) var(--accent);
  }

  .picture img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .choose {
    width: var(--inspector-width);
  }
</style>

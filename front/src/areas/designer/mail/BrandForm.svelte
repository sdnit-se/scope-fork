<script lang="ts">
  import { onDestroy } from 'svelte';

  import { t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Icon from '../ui/Icon.svelte';
  import { initial } from '../ui/initial.ts';
  import MenuButton from '../ui/MenuButton.svelte';
  import { bodyOf, lookOf } from './document.ts';
  import LinkInput from './LinkInput.svelte';
  import { colourIn, NETS } from './look.ts';
  import { BRAND_COLOURS, type Brand, type BrandColourId, FONTS, FONT_IDS, NET_IDS, limits } from './model.ts';
  import { Saving, type Standing } from './saving.ts';
  import { type BrandKept, type Line, addPicture, pictureUrl, prepared, saveBrand } from './store.ts';
  import Thumb from './Thumb.svelte';

  let { stored, designs }: { stored: BrandKept; designs: Line[] } = $props();

  const uid = $props.id();

  let brand = $state.raw(initial(() => stored.kit));

  let shown = $state(initial(() => designs[0]?.id ?? ''));

  let file = $state<HTMLInputElement>();

  let refused = $state('');

  let standing = $state.raw<Standing>({ is: 'saved' });

  const TROUBLE: Partial<Record<Standing['is'], string>> = {
    retrying: t('The CRM cannot be reached right now. What you changed stays here and is saved as soon as it can be.'),
    conflict: t('Someone else has changed the brand since you opened the page, so what you change here is not saved. Reload the page to see what applies.'),
    refused: t('The last thing you changed could not be saved. It stays here. Change it again, and the brand is saved.'),
  };

  const trouble = $derived(TROUBLE[standing.is]);

  const { id, kit } = initial(() => stored);

  /** What it is saved over, so that nobody writes over what somebody else has changed. */
  let seen = kit;

  const saving = new Saving<Brand, { revision: number; kit: Brand }>({
    revision: 0,
    draft: () => brand,
    send: (next) => saveBrand(id, next, seen),
    stored: (now) => (seen = now.kit),
    standing: (now) => (standing = now),
  });

  onDestroy(() => (saving.stop(), void saving.settle()));

  const design = $derived(designs.find((each) => each.id === shown) ?? designs[0]);

  function set(next: Brand) {
    brand = next;
    saving.touch();
  }

  function setColour(id: BrandColourId, hex: string | undefined) {
    if (hex !== undefined && hex !== brand.colors[id]) set({ ...brand, colors: { ...brand.colors, [id]: hex } });
  }

  /** What is no colour goes, so that the box says the one that holds. */
  function leftColour(id: BrandColourId, box: HTMLInputElement) {
    setColour(id, colourIn(box.value));
    box.value = brand.colors[id].toUpperCase();
  }

  async function upload(chosen: File | undefined) {
    if (!chosen) return;

    // Else the same file could not be chosen again.
    if (file) file.value = '';

    const ready = await prepared(chosen);
    const picture = ready ? await addPicture(ready) : undefined;

    refused = picture?.ok ? '' : (picture?.message ?? t('The file could not be read as a picture.'));

    if (picture?.ok) set({ ...brand, logo: picture.body.id });
  }
</script>

{#snippet field(key: 'name' | 'sender' | 'why' | 'unsub' | 'prefs', label: string)}
  <div class="form-row">
    <label class="form-label" for="{uid}-{key}">{label}</label>
    <input id="{uid}-{key}" class="field" value={brand[key]} maxlength={limits[key === 'name' ? 'Name' : 'Line'].max} oninput={(event) => (key !== 'name' || event.currentTarget.value.trim() !== '') && set({ ...brand, [key]: event.currentTarget.value })} />
  </div>
{/snippet}

{#snippet font(key: 'headFont' | 'textFont', label: string)}
  <div class="form-row">
    <label class="form-label" for="{uid}-{key}">{label}</label>
    <select id="{uid}-{key}" class="field" value={brand[key]} onchange={(event) => set({ ...brand, [key]: FONT_IDS.find((id) => id === event.currentTarget.value) ?? brand[key] })}>
      {#each FONT_IDS as id (id)}<option value={id}>{FONTS[id].name}</option>{/each}
    </select>
  </div>
{/snippet}

<div class="brand">
  <div class="stacked">
    <div class="lead">
      <h2 class="page-title">{t('Brand')}</h2>
      <p class="page-lead">{t('Colours, fonts, logo and footer that every design can follow. If you change them here, the designs and drafts follow. Emails that are already sent never change.')}</p>
      <span class={['hint', { refusal: trouble !== undefined }]} role="status">
        {#if standing.is === 'saved'}<Icon name="check" size="sm" />{t('Saved')}{:else if trouble}<Icon name="alert-triangle" size="sm" />{trouble}{:else}{t('Saving …')}{/if}
      </span>
    </div>

    <section class="boxed stacked" aria-labelledby="{uid}-colours">
      <h3 id="{uid}-colours">{t('Colours')}</h3>
      <div class="colours">
        {#each BRAND_COLOURS as one (one.id)}
          {const hex = $derived(brand.colors[one.id])}
          <div class="colour">
            <label class="colour-well well" style:background-color={hex}>
              <input type="color" aria-label={t('{colour}: choose a colour', { colour: one.name })} value={hex} oninput={(event) => setColour(one.id, event.currentTarget.value)} />
            </label>
            <input class="field" aria-label={t("{colour}: the colour's code", { colour: one.name })} value={hex.toUpperCase()} maxlength={limits.Color.max} spellcheck="false" oninput={(event) => setColour(one.id, colourIn(event.currentTarget.value, true))} onchange={(event) => leftColour(one.id, event.currentTarget)} />
            <span>{one.name}</span>
          </div>
        {/each}
      </div>
    </section>

    <section class="boxed stacked" aria-labelledby="{uid}-fonts">
      <h3 id="{uid}-fonts">{t('Fonts')}</h3>
      <div class="two">{@render font('headFont', t('Headings'))}{@render font('textFont', t('Text'))}</div>
      <p class="hint">{t('Inter shows for recipients who have the font on their computer. Others see Arial. The rest are in every email program.')}</p>
    </section>

    <section class="boxed stacked" aria-labelledby="{uid}-logo">
      <h3 id="{uid}-logo">{t('Logo')}</h3>
      <div class="logo">
        <div class="logo-box">
          {#if brand.logo}
            <img src={pictureUrl(brand.logo)} alt="" />
          {:else}
            <span class="wordmark"><b style:color={brand.colors.accent2}>#!</b> {brand.name.toUpperCase()}</span>
          {/if}
        </div>
        <div class="button-row">
          <Button icon="upload" onclick={() => file?.click()}>{t('Upload logo')}</Button>
          {#if brand.logo}<Button variant="ghost" onclick={() => set({ ...brand, logo: null })}>{t('Remove')}</Button>{/if}
          <input bind:this={file} class="visually-hidden" type="file" accept="image/*" aria-label={t('Upload a logo')} tabindex="-1" onchange={(event) => void upload(event.currentTarget.files?.[0])} />
        </div>
      </div>
      {#if refused !== ''}<p class="refusal" role="alert">{refused}</p>{/if}
      <p class="hint">{t('Without a picture, the name is written as the logo.')}</p>
      {@render field('name', t('Name in the logo'))}
    </section>

    <section class="boxed stacked" aria-labelledby="{uid}-footer">
      <h3 id="{uid}-footer">{t('Footer')}</h3>
      {@render field('sender', t('Sender in the footer'))}
      {@render field('why', t('Why the recipient gets the email'))}
      <div class="two">{@render field('unsub', t("The link's words: unsubscribe"))}{@render field('prefs', t("The link's words: choose mailings"))}</div>
      <p class="hint"><Icon name="shield-check" size="sm" />{t('The link to unsubscribe is in every email and cannot be removed. Both links lead to a page where the recipient chooses.')}</p>
    </section>

    <section class="boxed stacked" aria-labelledby="{uid}-social">
      <h3 id="{uid}-social">{t('Social links')}</h3>
      {#each NET_IDS as net (net)}
        <div class="form-row">
          <label class="form-label" for="{uid}-{net}">{NETS[net].name}</label>
          <LinkInput id="{uid}-{net}" value={brand.social?.[net]} onchange={(address) => set({ ...brand, social: { ...brand.social, [net]: address } })} />
        </div>
      {/each}
      <p class="hint">{t('The Social links part in an email leads here. An empty row gets no link and is not shown in the email.')}</p>
    </section>
  </div>

  {#if design}
    <aside class="preview" aria-label={t('How the designs look')}>
      <span class="form-label">{t('How the designs look')}</span>
      <MenuButton label={t('Design shown')} options={designs.map((each) => ({ value: each.id, label: each.name }))} value={design.id} onchange={(id) => (shown = id)} />
      <div class="framed-picture"><Thumb look={lookOf(design.doc)} body={bodyOf(design.doc)} {brand} width={400} height={540} /></div>
    </aside>
  {/if}
</div>

<style>
  .brand {
    display: grid;
    grid-template-columns: minmax(0, var(--form-width)) auto;
    align-items: start;
    justify-content: center;
    gap: var(--space-6);
    padding: var(--space-5) var(--space-5) var(--space-7);
  }

  .lead p {
    margin-bottom: var(--space-2);
  }

  .hint {
    display: flex;
    align-items: center;
    gap: var(--space-1h);
  }

  h3 {
    margin: 0;
    font-size: var(--text-md);
    font-weight: var(--weight-semibold);
  }

  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }

  .refusal {
    font-size: var(--text-sm);
  }

  .colours {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--space-2h);
  }

  .colour {
    display: grid;
    align-content: start;
    gap: var(--space-1h);
    color: var(--text-secondary);
    font-size: var(--text-xs);
  }

  .well {
    display: block;
    height: var(--control-height-lg);
    border-radius: var(--radius-md);
  }

  .well:focus-within {
    box-shadow: var(--focus);
  }

  .colour .field {
    min-height: var(--control-height-sm);
    padding: 0 var(--space-2);
    font-size: var(--text-xs);
    font-variant-numeric: tabular-nums;
  }

  .logo {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }

  .logo-box {
    display: grid;
    flex: none;
    place-items: center;
    width: var(--column-xl);
    height: var(--skeleton-sm);
    border-radius: var(--radius-md);
    background: var(--logo-ground);
  }

  .logo-box img {
    max-width: 80%;
    max-height: 70%;
  }

  .wordmark {
    color: var(--logo-ink);
    font-family: Helvetica, Arial, sans-serif;
    font-size: var(--text-lg);
    font-weight: 800;
    letter-spacing: var(--tracking-wide);
  }

  .preview {
    position: sticky;
    top: var(--space-5);
    display: grid;
    gap: var(--space-2);
    width: var(--brand-preview-width);
  }

  @container (max-width: 1040px) {
    .brand {
      grid-template-columns: minmax(0, var(--form-width));
    }

    .preview {
      display: none;
    }
  }
</style>

<script lang="ts">
  import { t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import Icon from '../ui/Icon.svelte';
  import Popover from '../ui/Popover.svelte';
  import Choice from '../ui/ChoiceField.svelte';
  import ColourField from './ColourField.svelte';
  import { bodyOf, designFrom, lookOf } from './document.ts';
  import type { Editor } from './editor.svelte.ts';
  import { newMisfit, say } from './fit.ts';
  import { BUTTON_LOOKS, buttonLook, colour, fontOf } from './look.ts';
  import { FONTS, FONT_IDS, limits } from './model.ts';
  import NumberField from '../ui/NumberField.svelte';
  import { refusal } from '../ui/refusal.ts';
  import SwitchField from '../ui/SwitchField.svelte';
  import Thumb from './Thumb.svelte';

  let {
    editor,
    onsavedesign,
    onfollow,
    onopendesign,
    onheader,
  }: {
    editor: Editor;
    onsavedesign: (name: string) => Promise<boolean>;
    onfollow: (design: string | null) => Promise<boolean>;
    onopendesign: (id: string) => void;
    onheader: () => void;
  } = $props();

  const uid = $props.id();

  const doc = $derived(editor.doc);

  const brand = $derived(editor.brand);

  const look = $derived(lookOf(doc).page);

  const own = $derived(editor.design);

  const refuse = refusal();

  const unfit = $derived(doc.kind === 'email' ? editor.designs.map((each) => (each.id === doc.design?.id ? undefined : newMisfit(doc, { ...doc, look: each.content }, []))) : []);

  const fontChoices = (which: 'head' | 'text') => [{ value: `@${which}`, label: t("The brand's: {font}", { font: fontOf(`@${which}`, brand).name }) }, ...FONT_IDS.map((id) => ({ value: String(id), label: FONTS[id].name }))];

  let swap = $state<Popover>();

  let naming = $state<string>();

  let refused = $state(false);

  let busy = $state(false);

  const made = $derived(naming === undefined ? undefined : designFrom(doc));

  async function saveDesign() {
    [busy, refused] = [true, false];

    const kept = await onsavedesign((naming ?? '').trim() || t('New design'));

    busy = false;

    if (kept) naming = undefined;
    else refused = true;
  }
</script>

{#snippet font(which: 'head' | 'text', value: string, set: (font: string) => void)}
  {const why = $derived(fontChoices(which).map((choice) => (choice.value === value ? undefined : refuse(() => set(choice.value), false))))}
  <div class="prop">
    <label class="prop-label" for="{uid}-{which}">{t('Fonts')}</label>
    <div class="prop-control">
      <select id="{uid}-{which}" class="field" {value} onchange={(event) => set(event.currentTarget.value)}>
        {#each fontChoices(which) as choice, at (choice.value)}<option value={choice.value} disabled={why[at] !== undefined}>{choice.label}</option>{/each}
      </select>
    </div>
  </div>
  {#if why.some(Boolean)}<p class="note">{why.find(Boolean)}</p>{/if}
{/snippet}

{#if doc.kind === 'design'}
  {#if !doc.content.header}
    <section class="group">
      <h3>{t('Header')}</h3>
      <Button size="small" icon="plus" onclick={onheader}>{t('Add header')}</Button>
      <p class="note">{t('The design has no header. With one, the logo is at the top of every email.')}</p>
    </section>
  {/if}
  <section class="group">
    <h3>{t('Page')}</h3>
    <Choice label={t('Width')} options={[{ value: 560, label: t('Narrow') }, { value: 600, label: t('Normal') }, { value: 640, label: t('Wide') }]} value={look.width} onchange={(width) => editor.patchPage({ ...look, width })} />
    <ColourField label={t('Around the email')} {brand} value={look.outer} onchange={(outer) => editor.patchPage({ ...look, outer })} />
    <NumberField label={t('Space above and below the email')} limit={limits.PageSpace} value={look.outerY} onchange={(outerY) => editor.patchPage({ ...look, outerY })} />
    <ColourField label={t('Background')} {brand} value={look.bg} onchange={(bg) => editor.patchPage({ ...look, bg })} />
    <NumberField label={t('Frame')} limit={limits.PageFrame} value={look.frameW} onchange={(frameW) => editor.patchPage({ ...look, frameW })} />
    {#if look.frameW > 0}<ColourField label={t("The frame's colour")} {brand} value={look.frameColor} onchange={(frameColor) => editor.patchPage({ ...look, frameColor })} />{/if}
  </section>
  <section class="group">
    <h3>{t('Headings')}</h3>
    {@render font('head', look.headFont, (headFont) => editor.patchPage({ ...look, headFont }))}
    <Choice label={t('Weight')} options={[{ value: 400, label: t('Light weight') }, { value: 600, label: t('Normal') }, { value: 700, label: t('Bold') }, { value: 800, label: t('Extra') }]} value={look.headWeight} onchange={(headWeight) => editor.patchPage({ ...look, headWeight })} />
    <SwitchField label={t('Capitals')} on={look.headCase === 'upper'} onchange={(upper) => editor.patchPage({ ...look, headCase: upper ? 'upper' : 'none' })} />
    <NumberField label={t('Large heading')} limit={limits.H1Size} value={look.h1} onchange={(h1) => editor.patchPage({ ...look, h1 })} />
    <NumberField label={t('Subheading')} limit={limits.H2Size} value={look.h2} onchange={(h2) => editor.patchPage({ ...look, h2 })} />
    <ColourField label={t('Colour')} {brand} value={look.headColor} onchange={(headColor) => editor.patchPage({ ...look, headColor })} />
  </section>
  <section class="group">
    <h3>{t('Text')}</h3>
    {@render font('text', look.textFont, (textFont) => editor.patchPage({ ...look, textFont }))}
    <NumberField label={t('Size')} limit={limits.BodySize} value={look.text} onchange={(size) => editor.patchPage({ ...look, text: size })} />
    <Choice label={t('Line spacing')} options={[{ value: 'tight', label: t('Tight') }, { value: 'normal', label: t('Normal spacing') }, { value: 'airy', label: t('Airy') }]} value={look.lh} onchange={(lh) => editor.patchPage({ ...look, lh })} />
    <ColourField label={t('Colour')} {brand} value={look.textColor} onchange={(textColor) => editor.patchPage({ ...look, textColor })} />
    <ColourField label={t('Links')} {brand} value={look.linkColor} onchange={(linkColor) => editor.patchPage({ ...look, linkColor })} />
    <SwitchField label={t('Underline links')} on={look.linkUnderline} onchange={(linkUnderline) => editor.patchPage({ ...look, linkUnderline })} />
  </section>
  <section class="group">
    <h3>{t('Buttons')}</h3>
    <Choice label={t('Shape')} options={BUTTON_LOOKS} value={look.btnLook} onchange={(btnLook) => editor.patchPage({ ...look, btnLook })} />
    <ColourField label={t('Colour')} {brand} value={look.btnBg} onchange={(btnBg) => editor.patchPage({ ...look, btnBg })} />
    <ColourField label={t('Text colour')} {brand} value={look.btnColor} onchange={(btnColor) => editor.patchPage({ ...look, btnColor })} />
    {#if !buttonLook(look.btnLook).boxed}<NumberField label={t('Rounded corners')} limit={limits.ButtonRadius} value={look.btnRadius} onchange={(btnRadius) => editor.patchPage({ ...look, btnRadius })} />{/if}
    <SwitchField label={t('Bold text')} on={look.btnBold} onchange={(btnBold) => editor.patchPage({ ...look, btnBold })} />
  </section>
  <details class="group">
    <summary><Icon name="chevron-right" size="sm" />{t('Space that parts and sections start with')}</summary>
    <NumberField label={t('Above and below a section')} limit={limits.SectionSpace} value={look.sectionY} onchange={(sectionY) => editor.patchPage({ ...look, sectionY })} />
    <NumberField label={t('Beside a section')} limit={limits.SectionSide} value={look.sectionX} onchange={(sectionX) => editor.patchPage({ ...look, sectionX })} />
    <NumberField label={t('Between columns')} limit={limits.ColumnGap} value={look.gap} onchange={(gap) => editor.patchPage({ ...look, gap })} />
    <NumberField label={t('Above and below a part')} limit={limits.UsualPartSpace} value={look.partY} onchange={(partY) => editor.patchPage({ ...look, partY })} />
  </details>
{:else}
  <section class="group">
    <h3>{t('Design')}</h3>
    <div class="pictured-row design">
      {#if own}<div class="pictured framed-picture"><Thumb look={own.content} body={own.content.starter} {brand} width={64} height={76} /></div>{:else}<div class="blank"></div>{/if}
      <div class="about">
        <b>{own?.name ?? doc.design?.name ?? t('Empty page')}</b>
        <span>
          {#if own}
            {t("The page style, header and footer are the design's.")} {(doc.design?.usedBy ?? 1) <= 1 ? t('Only this draft follows it.') : t('{drafts} drafts follow it and change when it changes.', { drafts: doc.design?.usedBy ?? 1 })}
          {:else if doc.design}
            {t("The page style, header and footer are the design's. It is archived, but the email follows it anyway.")}
          {:else}
            {t('The email has no design yet. Choose one, or save this look as a new one.')}
          {/if}
        </span>
      </div>
    </div>
    <div class="button-row buttons">
      {#if doc.design}<Button size="small" icon="brush" onclick={() => doc.design && onopendesign(doc.design.id)}>{t('Change the design')}</Button>{/if}
      <Button size="small" onclick={(event) => event.currentTarget instanceof Element && swap?.toggle(event.currentTarget)}>{t('Switch design')}</Button>
      <Button size="small" onclick={() => ((refused = false), (naming = doc.name))}>{t('Save as design')}</Button>
    </div>
  </section>
  <section class="group">
    <h3>{doc.design ? t('The look the design gives') : t('The look of an empty page')}</h3>
    <dl class="given">
      <dt>{t('Page')}</dt>
      <dd><span class="swatch" style:background-color={colour(look.bg, brand)}></span>{t('{width} px wide', { width: look.width })}</dd>
      <dt>{t('Headings')}</dt>
      <dd><span class="swatch" style:background-color={colour(look.headColor, brand)}></span>{t('{font}, {heading}/{subheading} px', { font: fontOf(look.headFont, brand).name, heading: look.h1, subheading: look.h2 })}</dd>
      <dt>{t('Text')}</dt>
      <dd><span class="swatch" style:background-color={colour(look.textColor, brand)}></span>{t('{font}, {size} px', { font: fontOf(look.textFont, brand).name, size: look.text })}</dd>
      <dt>{t('Links')}</dt>
      <dd><span class="swatch" style:background-color={colour(look.linkColor, brand)}></span>{look.linkUnderline ? t('Underlined') : t('Not underlined')}</dd>
      <dt>{t('Buttons')}</dt>
      <dd><span class="swatch" style:background-color={colour(look.btnBg, brand)}></span>{buttonLook(look.btnLook).boxed ? buttonLook(look.btnLook).label : t('{look}, {radius} px corners', { look: buttonLook(look.btnLook).label, radius: look.btnRadius })}</dd>
    </dl>
    <p class="note">{t('Each part and each section can still get a style of its own: select them in the email.')}</p>
  </section>

  <Popover bind:this={swap} label={t('Switch design')} end>
    {#snippet children(close)}
      <div class="swap">
        <div class="menu-heading">{t('Switch the look, keep the words')}</div>
        {#each unfit.filter((stop) => stop !== undefined).slice(0, 1) as stop (stop.part.id)}<p class="note" style:padding-inline="var(--space-2)">{say(stop, 'grey')}</p>{/each}
        {#each [...editor.designs, undefined] as each, at (each?.id ?? 'tom')}
          {const chosen = $derived((each?.id ?? null) === (doc.design?.id ?? null))}
          <button
            type="button"
            class="menu-line"
            aria-pressed={chosen}
            disabled={unfit[at] !== undefined}
            onclick={() => {
              close();

              if (!chosen) void onfollow(each?.id ?? null);
            }}
          >
            {#if each}<span class="pictured framed-picture"><Thumb look={each.content} body={each.content.starter} {brand} width={40} height={48} /></span>{:else}<span class="blank small"></span>{/if}
            <span>{each?.name ?? t('Empty page')}</span>
            {#if chosen}<Icon name="check" size="sm" />{/if}
          </button>
        {/each}
      </div>
    {/snippet}
  </Popover>

  {#if naming !== undefined && made}
    <Dialog title={t('Save as design')} wide onclose={() => (naming = undefined)}>
      <form
        class="stacked"
        onsubmit={(event) => {
          event.preventDefault();
          void saveDesign();
        }}
      >
        <p class="lead-line">{t('The design saves how the email looks: the page style, header, footer and how the sections are arranged. The words and pictures stay in the email, which then follows the new design.')}</p>
        <div class="split">
          <figure><div class="pictured framed-picture"><Thumb look={lookOf(doc)} body={bodyOf(doc)} {brand} width={190} height={250} /></div><figcaption>{t('The email')}</figcaption></figure>
          <Icon name="arrow-right" />
          <figure><div class="pictured framed-picture"><Thumb look={made} body={made.starter} {brand} width={190} height={250} /></div><figcaption>{t('The design')}</figcaption></figure>
        </div>
        <div class="form-row">
          <label class="form-label" for="{uid}-design-name">{t("The design's name")}</label>
          <input id="{uid}-design-name" class="field" maxlength={limits.Name.max} bind:value={naming} />
        </div>
        {#if refused}<p class="refusal" role="alert">{t('The design could not be saved right now. The email stays as it was. Try again.')}</p>{/if}
        <div class="button-row end"><Button onclick={() => (naming = undefined)}>{t('Cancel')}</Button><Button variant="primary" submit disabled={busy}>{t('Save design')}</Button></div>
      </form>
    </Dialog>
  {/if}
{/if}

<script lang="ts">
  import { t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import Icon from '../ui/Icon.svelte';
  import Choice from '../ui/ChoiceField.svelte';
  import ColourField from './ColourField.svelte';
  import { setColumns, setRatio, sharesOf, unset } from './document.ts';
  import type { Editor } from './editor.svelte.ts';
  import { firstWords, sectionAir } from './look.ts';
  import { type Look, type Role, type Section, limits } from './model.ts';
  import NumberField from '../ui/NumberField.svelte';
  import { refusal } from '../ui/refusal.ts';
  import PictureField from './PictureField.svelte';
  import SwitchField from '../ui/SwitchField.svelte';
  import Thumb from './Thumb.svelte';

  let { editor, section, look, role, onsave }: { editor: Editor; section: Section; look: Look; role: Role; onsave: (name: string, section: Section) => void } = $props();

  const uid = $props.id();

  const doc = $derived(editor.doc);

  const brand = $derived(editor.brand);

  const count = $derived(section.cols.length);

  const air = $derived(sectionAir(section, look.page));

  const PRESETS = {
    2: [[1, 1], [1, 2], [2, 1], [1, 3], [3, 1]],
    3: [[1, 1, 1], [2, 1, 1], [1, 2, 1], [1, 1, 2]],
  };

  const presets = (columns: number): readonly (readonly number[])[] => (columns === 2 ? PRESETS[2] : columns === 3 ? PRESETS[3] : []);

  const sameShares = (left: readonly number[], right: readonly number[]) => {
    const sum = (all: readonly number[]) => all.reduce((total, one) => total + one, 0);

    return left.length === right.length && left.every((share, at) => Math.abs(share / sum(left) - (right[at] ?? 0) / sum(right)) < 0.01);
  };

  const refuse = refusal();

  const blocked = $derived(presets(count).map((ratio) => (sameShares(ratio, sharesOf(section)) ? undefined : refuse(() => editor.change(setRatio(doc, section.id, ratio)), false))));

  let naming = $state<string>();
</script>

<section class="group">
  <h3>{t('Columns')}</h3>
  <Choice label={t('Number')} options={Array.from({ length: limits.Columns.max }, (_, at) => ({ value: at + 1, label: String(at + 1) }))} value={count} onchange={(wanted) => editor.change(setColumns(doc, section.id, wanted))} />
  {#if presets(count).length > 0}
    <div class="prop tall">
      <span class="prop-label">{t('Width')}</span>
      <div class="button-row">
        {#each presets(count) as ratio, at (ratio.join(':'))}
          <button type="button" class="preset" aria-label={t('Width {ratio}', { ratio: ratio.join(` ${t('to')} `) })} aria-pressed={sameShares(ratio, sharesOf(section))} disabled={blocked[at] !== undefined} onclick={() => editor.change(setRatio(doc, section.id, ratio))}>
            {#each ratio as share, at (at)}<span style:flex={share}></span>{/each}
          </button>
        {/each}
      </div>
    </div>
    {#if blocked.some(Boolean)}<p class="note">{blocked.find(Boolean)}</p>{/if}
  {/if}
  {#if count > 1}
    <NumberField label={t('Gap')} limit={limits.ColumnGap} value={air.gap} onchange={(gap) => editor.patchSection({ ...section, gap })} />
    <p class="note">{t('Drag the line between the columns in the email to choose the width freely, or move it with the arrow keys.')}</p>
  {/if}
</section>
<section class="group">
  <h3>{t('Background')}</h3>
  <ColourField label={t('Colour')} {brand} value={section.bg} onchange={(bg) => editor.patchSection({ ...section, bg })} onclear={() => editor.patchSection(unset(section, ['bg']))} />
  {#if section.img}
    {#key section.id}
      <PictureField label={t('Background picture')} value={section.img} onchange={(picture) => editor.patchSection({ ...section, img: picture.id })} onclear={() => editor.patchSection(unset(section, ['img']))} />
    {/key}
  {:else}
    <details class="inner">
      <summary><Icon name="chevron-right" size="sm" />{t('Background picture')}</summary>
      {#key section.id}
        <PictureField label={t('Background picture')} value={null} onchange={(picture) => editor.patchSection({ ...section, img: picture.id })} />
      {/key}
      <p class="note">{t('Not every email program shows background pictures. Also choose a colour, which shows where the picture is missing.')}</p>
    </details>
  {/if}
</section>
<section class="group">
  <h3>{t('Space')}</h3>
  <NumberField label={t('Above')} limit={limits.SectionSpace} value={air.pt} onchange={(pt) => editor.patchSection({ ...section, pt })} />
  <NumberField label={t('Below')} limit={limits.SectionSpace} value={air.pb} onchange={(pb) => editor.patchSection({ ...section, pb })} />
  <NumberField label={t('At the sides')} limit={limits.SectionSide} value={air.px} onchange={(side) => editor.patchSection({ ...section, px: side })} />
</section>
<section class="group">
  <h3>{t('Mobile')}</h3>
  <SwitchField label={t('Hide on mobile')} on={section.hideMobile ?? false} onchange={(hideMobile) => editor.patchSection({ ...section, hideMobile })} />
  {#if count > 1}<SwitchField label={t('Columns side by side')} on={section.keepMobile ?? false} onchange={(keepMobile) => editor.patchSection({ ...section, keepMobile })} />{/if}
  <p class="note">{count > 1 ? (section.keepMobile ? t('The columns stay side by side on mobile.') : t('On mobile the columns end up below each other.')) : t('Look under Mobile above the email to see how it turns out.')}</p>
</section>
{#if role === 'body' && doc.kind === 'email'}
  <section class="group">
    <h3>{t('Use again')}</h3>
    <Button icon="bookmark" size="small" onclick={() => (naming = firstWords(section))}>{t('Save section')}</Button>
    <p class="note">{t('A saved section is under Sections on the left, with its words and pictures.')}</p>
  </section>
{/if}

{#if naming !== undefined}
  <Dialog title={t('Save the section')} onclose={() => (naming = undefined)}>
    <form
      class="stacked"
      onsubmit={(event) => {
        event.preventDefault();
        onsave((naming ?? '').trim() || t('Section'), section);
        naming = undefined;
      }}
    >
      <p class="lead-line">{t('The section is saved as it is, with its words and pictures, and is then under Sections on the left.')}</p>
      <div class="pictured framed-picture"><Thumb {look} body={[section]} {brand} width={396} height={170} whole bare /></div>
      <div class="form-row">
        <label class="form-label" for="{uid}-name">{t('Name')}</label>
        <input id="{uid}-name" class="field" maxlength={limits.Name.max} bind:value={naming} />
      </div>
      <div class="button-row end"><Button onclick={() => (naming = undefined)}>{t('Cancel')}</Button><Button variant="primary" submit>{t('Save section')}</Button></div>
    </form>
  </Dialog>
{/if}

<script lang="ts">
  import { t } from '../lib/text.ts';
  import Icon from '../ui/Icon.svelte';
  import { css, px } from './css.ts';
  import './email.css';
  import EmailPart, { type Drawing } from './EmailPart.svelte';
  import { MOBILE, colour, columnWidths, fontOf, percents, says, sectionAir } from './look.ts';
  import type { Look, Role, Section } from './model.ts';
  import { pictureUrl } from './store.ts';

  let { look, body, drawing, bare = false }: { look: Look; body: readonly Section[]; drawing: Drawing; bare?: boolean } = $props();

  const page = $derived(look.page);

  const hex = (value: string | null | undefined) => colour(value, drawing.brand);

  const edit = $derived(drawing.mode === 'edit');
</script>

{#snippet drawn(each: Section, role: Role)}
  {const locked = $derived(drawing.kind === 'email' && role !== 'body')}
  {const hidden = $derived(Boolean(each.hideMobile) && drawing.mobile)}
  {const picture = $derived(pictureUrl(each.img))}
  {const air = $derived(sectionAir(each, page, drawing.mobile))}
  {const rooms = $derived(columnWidths(each, page, role === 'body'))}
  {const backdrop = $derived(hex(each.bg) || hex(role === 'body' ? page.bg : page.outer))}
  {#if !hidden || edit}
    <div
      class={['em-sec', { fixed: locked, 'hidden-mobile': hidden, sel: drawing.selection?.layer === 'section' && drawing.selection.section === each.id, 'is-carried': drawing.carried === each.id }]}
      data-sec={each.id}
      data-role={role === 'body' ? undefined : role}
      {@attach css({
        padding: `${px(air.pt)} ${px(air.px)} ${px(air.pb)}`,
        'background-color': hex(each.bg),
        'background-image': picture === '' ? undefined : `url("${picture}")`,
        'background-size': picture === '' ? undefined : 'cover',
        'background-position': picture === '' ? undefined : 'center',
      })}
    >
      {#if hidden}<div class="em-hidden-note"><Icon name="eye-off" size="sm" /> {t('Hidden on mobile')}</div>{/if}
      <div class={['em-cols', { kept: each.keepMobile }]} style:grid-template-columns={percents(each).map((width) => `minmax(0, ${width}%)`).join(' ')}>
        {#each each.cols as col, at (col.id)}
          <div
            class="em-col"
            data-col={col.id}
            {@attach css(
              drawing.mobile && !each.keepMobile
                ? { 'padding-top': at > 0 ? px(MOBILE.between) : undefined }
                : { 'padding-left': at > 0 ? px(Math.floor(air.gap / 2)) : undefined, 'padding-right': at < each.cols.length - 1 ? px(Math.floor(air.gap / 2)) : undefined },
            )}
          >
            {#each col.parts as part (part.id)}
              {#if !locked || says(part)}<EmailPart {part} section={each.id} {drawing} {backdrop} room={rooms[at] ?? 0} writable={edit && drawing.kind === 'email' && !locked} />{/if}
            {:else}
              {#if edit && !locked}<button type="button" class="em-empty" onclick={() => drawing.pick?.({ layer: 'section', section: each.id })}>{t('Drag a part here')}</button>{/if}
            {/each}
          </div>
        {/each}
      </div>
    </div>
  {/if}
{/snippet}

<div
  class={['em', { mobile: drawing.mobile, edit, carrying: drawing.carried !== undefined }]}
  {@attach css({
    '--em-link': hex(page.linkColor),
    '--em-deco': page.linkUnderline ? 'underline' : 'none',
    background: hex(page.outer),
    'font-family': fontOf(page.textFont, drawing.brand).css,
    'font-size': px(page.text),
    color: hex(page.textColor),
  })}
>
  <div class="em-body" {@attach css({ width: px(drawing.mobile ? MOBILE.width : page.width), padding: `${px(page.outerY)} 0` })}>
    {#if look.header && !bare}{@render drawn(look.header, 'header')}{/if}
    <div class="em-main" {@attach css({ background: hex(page.bg), border: page.frameW ? `${page.frameW}px solid ${hex(page.frameColor)}` : undefined })}>
      {#each body as each (each.id)}{@render drawn(each, 'body')}{/each}
      {#if edit && body.length === 0}
        <div class="em-start">
          {#if drawing.kind === 'design'}
            <b>{t('The design starts empty')}</b><span>{t('Drag parts here if new emails should start with a layout.')}</span>
          {:else}
            <b>{t('Drag your first part here')}</b><span>{t('The parts are on the left. Drop one beside another to make columns.')}</span>
          {/if}
        </div>
      {/if}
    </div>
    {#if !bare}{@render drawn(look.footer, 'footer')}{/if}
  </div>
</div>

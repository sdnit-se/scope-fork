<script lang="ts" module>
  import type { Selection } from './document.ts';
  import type { Brand, Page, Part } from './model.ts';

  export type Drawing = {
    page: Page;
    brand: Brand;
    kind: 'email' | 'design';
    mode: 'edit' | 'static';
    mobile: boolean;
    standIn: boolean;
    selection?: Selection | undefined;
    misfits?: readonly string[];
    carried?: string | undefined;
    change?: (part: Part, group: string) => void;
    pick?: (selection: Selection) => void;
    undo?: () => void;
    redo?: () => void;
  };
</script>

<script lang="ts">
  import { t } from '../lib/text.ts';
  import Icon from '../ui/Icon.svelte';
  import { css, px } from './css.ts';
  import { KINDS, RESOLVED, airOf, boxOf } from './kinds.ts';
  import { BUTTON_SIZE, CARD_PAPER, LABEL, LINE_HEIGHT, MOBILE, NETS, PROMPT, STAND_IN, buttonLook, colour, examplePicture, fontOf, isLight, over } from './look.ts';
  import RichText from './RichText.svelte';
  import { type Held, bodyText, isEmpty, lineText, plainText } from './richtext.ts';
  import { pictureUrl } from './store.ts';

  let { part, section, drawing, writable, backdrop, room }: { part: Part; section: string; drawing: Drawing; writable: boolean; backdrop: string; room: number } = $props();

  const look = $derived(drawing.page);

  const hex = (value: string | null | undefined) => colour(value, drawing.brand);

  const headFont = $derived(fontOf(look.headFont, drawing.brand).css);

  const air = $derived(airOf(part, look));

  const box = $derived(boxOf(part));

  const edit = $derived(drawing.mode === 'edit');

  const selected = $derived(drawing.selection?.layer === 'part' && drawing.selection.part === part.id);

  const info = $derived(KINDS[part.type]);

  const justify = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;

  const pickable = $derived(edit && drawing.pick !== undefined && !(writable && ['heading', 'text', 'button', 'consultant', 'event', 'quote'].includes(part.type)));

  const pictured = $derived(part.type === 'image' || part.type === 'video');

  const frame = $derived({
    'padding-top': px(air.pt),
    'padding-bottom': px(air.pb),
    'padding-left': px(box.px),
    'padding-right': px(box.px),
    background: hex(box.bg),
    border: !pictured && box.bw ? `${box.bw}px solid ${hex(box.bc ?? '@ink')}` : undefined,
    'border-radius': !pictured && box.br ? px(box.br) : undefined,
  });

  const faded = (percent: number, behind = backdrop) => over(hex(look.textColor), behind, percent);
</script>

{#snippet words(held: Held, key: string, standIn: string, prompt: string, main = false)}
  {#if writable}
    <RichText
      value={held.rich}
      kind={held.kind}
      editable
      placeholder={prompt}
      label={prompt}
      name={main ? part.id : undefined}
      onchange={(rich) => drawing.change?.({ ...part, [key]: held.keep(rich) }, `type:${part.id}:${key}`)}
      onundo={drawing.undo}
      onredo={drawing.redo}
    />
  {:else if !isEmpty(held.rich)}
    <RichText value={held.rich} kind={held.kind} />
  {:else if drawing.standIn}
    <span class="em-stand">{standIn}</span>
  {/if}
{/snippet}

{#snippet picture(src: string | null | undefined, alt: string, width: number, align: 'left' | 'center' | 'right', radius: number)}
  {const url = $derived(pictureUrl(src))}
  {const wide = $derived(Math.max(Math.floor(((room - 2 * (box.px ?? 0)) * width) / 100), 4 * (box.bw ?? 0), 1))}
  <div class="em-row em-pic" style:justify-content={justify[align]}>
    <div
      class={['em-img', { none: url === '' }]}
      {@attach css({ ...(drawing.mobile && (width === 100 || wide > MOBILE.small) ? { width: '100%' } : { width: px(wide - 2 * (box.bw ?? 0)), 'box-sizing': 'content-box', 'flex-shrink': '0' }), border: box.bw ? `${box.bw}px solid ${hex(box.bc ?? '@ink')}` : undefined, 'border-radius': px(Math.max(radius, box.br ?? 0)) })}
    >
      {#if url !== ''}
        <img src={url} {alt} draggable="false" />
      {:else if drawing.standIn}
        <img src={examplePicture(drawing.brand)} alt="" draggable="false" />
        {#if edit}<span class="em-example">{t('Example picture')}</span>{/if}
      {:else}
        <div class="em-noimg">{#if edit}<Icon name="photo" /><span>{t('Choose a picture on the right, or drop one here')}</span>{:else}{info.name}{/if}</div>
      {/if}
    </div>
  </div>
{/snippet}

<div
  class={['em-part', { sel: selected, misfit: drawing.misfits?.includes(part.id), 'is-carried': drawing.carried === part.id }]}
  data-part={part.id}
  data-type={part.type}
  onfocusin={() => drawing.pick?.({ layer: 'part', section, part: part.id })}
  {@attach css(frame)}
>
  {#if pickable}
    <button type="button" class="em-pick" onclick={() => drawing.pick?.({ layer: 'part', section, part: part.id })}>{t('Select {part}', { part: info.name.toLowerCase() })}</button>
  {/if}

  {#if part.type === 'heading'}
    {const own = $derived(RESOLVED.heading(part, look))}
    <div
      class="em-h"
      role="heading"
      aria-level={part.level}
      {@attach css({
        'font-family': headFont,
        'font-size': px(drawing.mobile ? Math.min(own.size, MOBILE.heading) : own.size),
        'line-height': 1.18,
        'font-weight': look.headWeight,
        color: hex(own.color),
        'text-align': part.align ?? 'left',
        'text-transform': own.case === 'upper' ? 'uppercase' : undefined,
        'letter-spacing': `${(part.spacing ?? (own.case === 'upper' ? 1 : -1)) / 100}em`,
      })}
    >
      {@render words(lineText(part.text), 'text', STAND_IN[part.level === 1 ? 'h1' : part.level === 2 ? 'h2' : 'h3'], PROMPT.heading, true)}
    </div>
  {:else if part.type === 'text'}
    {const own = $derived(RESOLVED.text(part, look))}
    <div {@attach css({ 'font-size': px(own.size), 'line-height': LINE_HEIGHT[own.lh], color: hex(own.color), 'text-align': part.align ?? 'left' })}>
      {@render words(bodyText(part.text), 'text', STAND_IN.text, PROMPT.text, true)}
    </div>
  {:else if part.type === 'image'}
    {@render picture(part.src, part.alt ?? '', part.width, part.align ?? 'center', part.radius ?? 0)}
  {:else if part.type === 'video'}
    {@render picture(part.src, part.alt ?? '', 100, 'center', part.radius ?? 0)}
    {#if part.src || edit || drawing.standIn}
      <div class={['em-film', { faint: !part.link }]} style:color={hex(look.linkColor)}>▶ {t('email: Watch the film')}</div>
    {/if}
  {:else if part.type === 'button'}
    {const own = $derived(RESOLVED.button(part, look))}
    {const fill = $derived(hex(own.bg))}
    {const drawn = $derived(buttonLook(own.look))}
    {const size = $derived(BUTTON_SIZE[part.size ?? 'm'])}
    <div style:text-align={part.full ? 'center' : (part.align ?? 'left')} style:font-size="0">
      <div
        class={['em-btn', { full: part.full, raised: drawn.raised, faint: !part.link && !drawing.standIn }]}
        {@attach css({
          'font-family': headFont,
          'font-size': px(size.font),
          padding: size.padding,
          'border-radius': px(drawn.boxed ? 0 : own.radius),
          'font-weight': look.btnBold ? undefined : 400,
          '--em-edge': drawn.boxed ? hex('@ink') : fill,
          background: drawn.filled ? fill : undefined,
          color: hex(own.color),
        })}
      >
        {@render words(plainText(part.label), 'label', STAND_IN.button, PROMPT.button)}
      </div>
    </div>
  {:else if part.type === 'divider'}
    <div class="em-row" style:justify-content={justify[part.align ?? 'center']}>
      <div {@attach css({ width: `${part.width}%`, 'border-top': `${Math.max(1, part.thick)}px ${part.line ?? 'solid'} ${part.color ? hex(part.color) : over(hex('@ink'), backdrop, 25)}` })}></div>
    </div>
  {:else if part.type === 'spacer'}
    <div class="em-spacer" style:height={px(part.h)}></div>
  {:else if part.type === 'social'}
    {const tone = $derived(part.look === 'accent' ? hex('@accent') : part.look === 'light' ? '#ffffff' : hex(look.headColor))}
    {const size = $derived(Math.max(16, part.size))}
    <div class={['em-social', { round: part.badge !== 'plain' }]} style:text-align={part.align ?? 'center'}>
      {#each part.nets as net (net)}
        {#if part.badge === 'plain'}
          <span class="plain" {@attach css({ color: tone, 'font-size': px(Math.max(12, Math.floor((size * 9) / 20))) })}>{NETS[net].name}</span>
        {:else}
          <span class="round" title={NETS[net].name} {@attach css({ width: px(size), height: px(size), 'line-height': px(size), background: tone, color: isLight(tone) ? '#1c1c1c' : '#ffffff', 'font-size': px(Math.floor((size * 2) / 5)) })}>{NETS[net].badge}</span>
        {/if}
      {/each}
    </div>
  {:else if part.type === 'consultant'}
    {const own = $derived(RESOLVED.consultant(part))}
    <div class="em-card" style:border-color={hex(own.bc)}>
      <div class="em-ava" style:background-color={hex(own.hue)}></div>
      <div class="em-card-t" {@attach css({ 'font-family': headFont, color: hex(look.headColor) })}>{@render words(plainText(part.role), 'role', STAND_IN.role, PROMPT.role)}</div>
      <div class="em-card-s" style:color={faded(80, CARD_PAPER)}>{@render words(plainText(part.skills), 'skills', STAND_IN.skills, PROMPT.skills)}</div>
      <div class="em-card-w" style:color={faded(80, CARD_PAPER)}>{@render words(plainText(part.when), 'when', STAND_IN.when, PROMPT.when)}</div>
      {#if part.link || edit || drawing.standIn}
        <div class={['em-card-a', { faint: !part.link && !drawing.standIn }]} style:color={hex(look.linkColor)}>{part.label || LABEL.consultant} →</div>
      {/if}
    </div>
  {:else if part.type === 'event'}
    {const own = $derived(RESOLVED.event(part, look))}
    <div class="em-ev" {@attach css({ 'border-color': hex(own.bc), color: hex(look.textColor) })}>
      {#each [[t('email: When'), part.when, 'when', STAND_IN.eventWhen, PROMPT.eventWhen], [t('email: Where'), part.where, 'where', STAND_IN.eventWhere, PROMPT.eventWhere], [t('email: Seats'), part.seats, 'seats', STAND_IN.eventSeats, PROMPT.eventSeats]] as const as [label, value, key, standIn, prompt] (key)}
        {#if writable || value || drawing.standIn}
          <div class="em-ev-r"><span class="em-ev-l">{label}</span><div>{@render words(plainText(value), key, standIn, prompt)}</div></div>
        {/if}
      {/each}
      {#if part.link || edit || drawing.standIn}
        <div class={['em-ev-b', { faint: !part.link && !drawing.standIn }]} {@attach css({ 'border-radius': px(look.btnRadius), background: hex(own.btnBg), color: hex(look.btnColor) })}><span style:font-family={headFont}>{part.label || LABEL.event}</span></div>
      {/if}
    </div>
  {:else if part.type === 'quote'}
    <div class="em-quote" style:border-color={hex(RESOLVED.quote(part).accent)}>
      <div class="em-quote-t" {@attach css({ 'font-family': headFont, color: hex(look.headColor) })}>{@render words(lineText(part.text), 'text', STAND_IN.quote, PROMPT.quote, true)}</div>
      {#if writable || part.who || drawing.standIn}
        <div class="em-quote-w" style:color={faded(70)}>{@render words(plainText(part.who), 'who', STAND_IN.who, PROMPT.who)}</div>
      {/if}
    </div>
  {:else if part.type === 'logo'}
    {const logo = $derived(pictureUrl(drawing.brand.logo))}
    <div class="em-logo" {@attach css({ 'text-align': part.align ?? 'left', 'font-size': px(part.size), color: part.tone === 'light' ? '#ffffff' : hex('@ink') })}>
      {#if logo !== ''}
        <img src={logo} alt={drawing.brand.name} style:height={px(Math.floor((part.size * 7) / 5))} />
      {:else}
        <span style:color={hex('@accent2')}>#!</span> {drawing.brand.name.toUpperCase()}
      {/if}
    </div>
  {:else if part.type === 'footer'}
    <div class="em-foot" {@attach css({ 'text-align': part.align ?? 'left', 'font-size': px(part.size), color: part.color ? hex(part.color) : faded(72) })}>
      {drawing.brand.sender}<br />{#if drawing.brand.why}{drawing.brand.why}<br />{/if}<u>{drawing.brand.unsub}</u> · <u>{drawing.brand.prefs}</u>
    </div>
  {/if}
</div>

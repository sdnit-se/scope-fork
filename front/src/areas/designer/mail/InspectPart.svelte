<script lang="ts">
  import { MAIL } from '../lib/route.ts';
  import { t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Icon from '../ui/Icon.svelte';
  import Choice from '../ui/ChoiceField.svelte';
  import ColourField from './ColourField.svelte';
  import CropDialog from './CropDialog.svelte';
  import { patchPart, unset, withBox } from './document.ts';
  import type { Editor } from './editor.svelte.ts';
  import { say } from './fit.ts';
  import { KINDS, RESOLVED, airOf, boxOf, followed, strays } from './kinds.ts';
  import LinkField from './LinkField.svelte';
  import { BUTTON_LOOKS, NETS, buttonLook } from './look.ts';
  import { type Align, NET_IDS, type Page, type Part, limits } from './model.ts';
  import NumberField from '../ui/NumberField.svelte';
  import PictureField from './PictureField.svelte';
  import SwitchField from '../ui/SwitchField.svelte';
  import WordField from '../ui/WordField.svelte';

  let { editor, part, look, wordy }: { editor: Editor; part: Part; look: Page; wordy: boolean } = $props();

  const brand = $derived(editor.brand);

  const kind = $derived(KINDS[part.type]);

  const box = $derived(boxOf(part));

  const air = $derived(airOf(part, look));

  const ALIGN = [
    { value: 'left', label: t('Left') },
    { value: 'center', label: t('Centre') },
    { value: 'right', label: t('Right') },
  ] as const satisfies readonly { value: Align; label: string }[];

  let cropping = $state(false);

  const blocked = $derived(part.type === 'social' ? NET_IDS.map((net) => (part.nets.includes(net) ? undefined : editor.misfit(patchPart(editor.doc, { ...part, nets: NET_IDS.filter((each) => each === net || part.nets.includes(each)) })))) : []);

  const linkStop = $derived(blocked.find((stop) => stop !== undefined));
</script>

{#snippet follows(words: string)}
  {#if strays(part)}<button type="button" class="text-button reset" onclick={() => editor.patch(unset(part, followed(part.type)))}><Icon name="refresh" size="sm" />{words}</button>{/if}
{/snippet}

{#each editor.misfits.filter((one) => one.part.id === part.id).slice(0, 1) as misfit (misfit.part.id)}<section class="group"><p class="note">{say(misfit, 'stored')}</p></section>{/each}

{#if !wordy && kind.words.length > 0}
  <section class="group">
    <p class="note">{t('A design has no words or pictures: they are written in each email. Here you choose how the part looks.')}</p>
  </section>
{/if}

{#if part.type === 'heading'}
  {const own = $derived(RESOLVED.heading(part, look))}
  <section class="group">
    <h3>{t('Heading')}</h3>
    <Choice label={t('Level')} options={[{ value: 1, label: t('Large') }, { value: 2, label: t('Medium') }, { value: 3, label: t('Small') }]} value={part.level} onchange={(level) => editor.patch({ ...unset(part, ['size']), level })} />
    <Choice label={t('Alignment')} options={ALIGN} value={part.align ?? 'left'} onchange={(align) => editor.patch({ ...part, align })} />
    <NumberField label={t('Size')} limit={limits.HeadingSize} value={own.size} onchange={(size) => editor.patch({ ...part, size })} />
    <ColourField label={t('Colour')} {brand} value={own.color} onchange={(color) => editor.patch({ ...part, color })} />
    <SwitchField label={t('Capitals')} on={own.case === 'upper'} onchange={(upper) => editor.patch({ ...part, case: upper ? 'upper' : 'none' })} />
    <NumberField label={t('Letter spacing')} limit={limits.LetterSpacing} unit="%" value={part.spacing ?? 0} onchange={(spacing) => editor.patch({ ...part, spacing })} />
    {@render follows(t("Follow the email's look"))}
  </section>
{:else if part.type === 'text'}
  {const own = $derived(RESOLVED.text(part, look))}
  <section class="group">
    <h3>{t('Text')}</h3>
    <Choice label={t('Alignment')} options={ALIGN} value={part.align ?? 'left'} onchange={(align) => editor.patch({ ...part, align })} />
    <NumberField label={t('Size')} limit={limits.TextSize} value={own.size} onchange={(size) => editor.patch({ ...part, size })} />
    <Choice label={t('Line spacing')} options={[{ value: 'tight', label: t('Tight') }, { value: 'normal', label: t('Normal spacing') }, { value: 'airy', label: t('Airy') }]} value={own.lh} onchange={(lh) => editor.patch({ ...part, lh })} />
    <ColourField label={t('Colour')} {brand} value={own.color} onchange={(color) => editor.patch({ ...part, color })} />
    {@render follows(t("Follow the email's look"))}
  </section>
{:else if part.type === 'image'}
  {const whole = $derived(part.crop?.of ?? part.src)}
  {#if wordy}
    <section class="group">
      <h3>{t('Picture')}</h3>
      {#key part.id}
        <PictureField label={t('Picture')} value={whole} onchange={(picture) => editor.patch({ ...part, src: picture.id, crop: null }, `picture:${part.id}`)} />
      {/key}
      <WordField limit={limits.Line} label={t('Description')} value={part.alt} placeholder={t('For anyone who cannot see the picture')} onchange={(alt) => editor.patch({ ...part, alt })} />
      <LinkField label={t('Link')} value={part.link} onchange={(link) => editor.patch({ ...part, link })} />
    </section>
  {/if}
  <section class="group">
    <h3>{t('Size')}</h3>
    <NumberField label={t('Width')} limit={limits.ImageWidth} unit="%" value={part.width} onchange={(width) => editor.patch({ ...part, width })} />
    <Choice label={t('Alignment')} options={ALIGN} value={part.align ?? 'center'} onchange={(align) => editor.patch({ ...part, align })} />
    <NumberField label={t('Rounded corners')} limit={limits.ImageRadius} value={part.radius ?? 0} onchange={(radius) => editor.patch({ ...part, radius })} />
  </section>
  {#if wordy}
    <section class="group">
      <h3>{t('Cropping')}</h3>
      <div class="button-row buttons">
        <Button icon="crop" size="small" disabled={!whole} onclick={() => (cropping = true)}>{part.crop ? t('Change the crop') : t('Crop the picture')}</Button>
        {#if part.crop}<Button variant="ghost" size="small" onclick={() => editor.patch({ ...part, src: part.crop?.of ?? part.src ?? null, crop: null })}>{t('Show all')}</Button>{/if}
      </div>
      {#if !whole}<p class="note">{t('Choose a picture first.')}</p>{/if}
    </section>
    {#if cropping && whole}
      <CropDialog
        {whole}
        crop={part.crop}
        onclose={() => (cropping = false)}
        onsave={(cut) => {
          editor.patch({ ...part, ...cut }, undefined);
          cropping = false;
        }}
      />
    {/if}
  {/if}
{:else if part.type === 'button'}
  {const own = $derived(RESOLVED.button(part, look))}
  <section class="group">
    <h3>{t('Button')}</h3>
    {#if wordy}
      <WordField limit={limits.Line} label={t('Text')} value={part.label} placeholder={t("The button's text")} onchange={(label) => editor.patch({ ...part, label })} />
      <LinkField label={t('Link')} value={part.link} onchange={(link) => editor.patch({ ...part, link })} />
      {#if !part.link}<p class="note">{t('Without a link nothing happens when somebody presses it.')}</p>{/if}
    {/if}
    <Choice label={t('Alignment')} options={ALIGN} value={part.align ?? 'left'} onchange={(align) => editor.patch({ ...part, align })} />
    <Choice label={t('Size')} options={[{ value: 's', label: t('Small') }, { value: 'm', label: t('Medium') }, { value: 'l', label: t('Large') }]} value={part.size ?? 'm'} onchange={(size) => editor.patch({ ...part, size })} />
    <SwitchField label={t('Full width')} on={part.full ?? false} onchange={(full) => editor.patch({ ...part, full })} />
  </section>
  <section class="group">
    <h3>{t('Appearance')}</h3>
    <Choice label={t('Shape')} options={BUTTON_LOOKS} value={own.look} onchange={(value) => editor.patch({ ...part, look: value })} />
    <ColourField label={t('Colour')} {brand} value={own.bg} onchange={(bg) => editor.patch({ ...part, bg })} />
    <ColourField label={t('Text colour')} {brand} value={own.color} onchange={(color) => editor.patch({ ...part, color })} />
    {#if !buttonLook(own.look).boxed}<NumberField label={t('Rounded corners')} limit={limits.ButtonRadius} value={own.radius} onchange={(radius) => editor.patch({ ...part, radius })} />{/if}
    {@render follows(t("Follow the email's buttons"))}
  </section>
{:else if part.type === 'divider'}
  <section class="group">
    <h3>{t('Divider')}</h3>
    <ColourField label={t('Colour')} {brand} value={part.color ?? '@ink'} onchange={(color) => editor.patch({ ...part, color })} />
    <NumberField label={t('Thickness')} limit={limits.LineThickness} value={part.thick} onchange={(thick) => editor.patch({ ...part, thick })} />
    <NumberField label={t('Width')} limit={limits.DividerWidth} unit="%" value={part.width} onchange={(width) => editor.patch({ ...part, width })} />
    <Choice label={t('Alignment')} options={ALIGN} value={part.align ?? 'center'} onchange={(align) => editor.patch({ ...part, align })} />
    <Choice label={t('Line')} options={[{ value: 'solid', label: t('Solid') }, { value: 'dashed', label: t('Dashed') }, { value: 'dotted', label: t('Dotted') }]} value={part.line ?? 'solid'} onchange={(line) => editor.patch({ ...part, line })} />
  </section>
{:else if part.type === 'spacer'}
  <section class="group">
    <h3>{t('Spacer')}</h3>
    <NumberField label={t('Height')} limit={limits.SpacerHeight} value={part.h} onchange={(h) => editor.patch({ ...part, h })} />
  </section>
{:else if part.type === 'social'}
  <section class="group">
    <h3>{t('Social links')}</h3>
    <div class="prop tall">
      <span class="prop-label">{t('Show')}</span>
      <div class="button-row">
        {#each NET_IDS as net, at (net)}
          <button type="button" class="chip" aria-pressed={part.nets.includes(net)} disabled={blocked[at] !== undefined} onclick={() => editor.patch({ ...part, nets: NET_IDS.filter((each) => (each === net ? !part.nets.includes(net) : part.nets.includes(each))) })}>{NETS[net].name}</button>
        {/each}
      </div>
    </div>
    {#if linkStop}<p class="note">{say(linkStop, 'link')}</p>{/if}
    <Choice label={t('Colour')} options={[{ value: 'dark', label: t('Dark') }, { value: 'accent', label: t('Accent') }, { value: 'light', label: t('Light') }]} value={part.look ?? 'dark'} onchange={(value) => editor.patch({ ...part, look: value })} />
    <Choice label={t('Shape')} options={[{ value: 'round', label: t('Round') }, { value: 'plain', label: t('Name only') }]} value={part.badge ?? 'round'} onchange={(badge) => editor.patch({ ...part, badge })} />
    <NumberField label={t('Size')} limit={limits.BadgeSize} value={part.size} onchange={(size) => editor.patch({ ...part, size })} />
    <Choice label={t('Alignment')} options={ALIGN} value={part.align ?? 'center'} onchange={(align) => editor.patch({ ...part, align })} />
    <p class="note">{t('The addresses come from the brand, and only those that have an address go with the email.')} <a href={MAIL.brand}>{t('Open Brand')}</a></p>
  </section>
{:else if part.type === 'video'}
  <section class="group">
    <h3>{t('Video')}</h3>
    <p class="note">{t('In an email, a video is a picture that links to the film.')}</p>
    {#if wordy}
      {#key part.id}
        <PictureField label={t('Picture')} value={part.src} onchange={(picture) => editor.patch({ ...part, src: picture.id })} />
      {/key}
      <LinkField label={t('Link to the film')} value={part.link} onchange={(link) => editor.patch({ ...part, link })} />
      {#if !part.link}<p class="note">{t('Without a link nothing happens when somebody presses it.')}</p>{/if}
      <WordField limit={limits.Line} label={t('Description')} value={part.alt} placeholder={t('For anyone who cannot see the picture')} onchange={(alt) => editor.patch({ ...part, alt })} />
    {/if}
    <NumberField label={t('Rounded corners')} limit={limits.VideoRadius} value={part.radius ?? 0} onchange={(radius) => editor.patch({ ...part, radius })} />
  </section>
{:else if part.type === 'consultant'}
  {#if wordy}
    <section class="group">
      <h3>{t('Consultant card')}</h3>
      <WordField limit={limits.Line} label={t('Role')} value={part.role} placeholder={t('Senior DevOps consultant')} onchange={(role) => editor.patch({ ...part, role })} />
      <WordField limit={limits.Line} label={t('Skills')} value={part.skills} placeholder={t('Kubernetes, AWS')} onchange={(skills) => editor.patch({ ...part, skills })} />
      <WordField limit={limits.Line} label={t('Available')} value={part.when} placeholder={t('Available from 1 December')} onchange={(when) => editor.patch({ ...part, when })} />
      <WordField limit={limits.Line} label={t("The link's text")} value={part.label} placeholder={t('email: Book a call')} onchange={(label) => editor.patch({ ...part, label })} />
      <LinkField label={t('Link')} value={part.link} onchange={(link) => editor.patch({ ...part, link })} />
      {#if !part.link}<p class="note">{t("The link's text shows in the email only when the card has a link.")}</p>{/if}
    </section>
  {/if}
  <section class="group">
    <h3>{t('Appearance')}</h3>
    <ColourField label={t("The circle's colour")} {brand} value={RESOLVED.consultant(part).hue} onchange={(hue) => editor.patch({ ...part, hue })} />
    <ColourField label={t("The frame's colour")} {brand} value={RESOLVED.consultant(part).bc} onchange={(bc) => editor.patch({ ...part, bc })} />
  </section>
{:else if part.type === 'event'}
  {#if wordy}
    <section class="group">
      <h3>{t('Event box')}</h3>
      <WordField limit={limits.Line} label={t('When')} value={part.when} placeholder={t('Tuesday 3 December, 08.00')} onchange={(when) => editor.patch({ ...part, when })} />
      <WordField limit={limits.Line} label={t('Where')} value={part.where} placeholder={t('Place')} onchange={(where) => editor.patch({ ...part, where })} />
      <WordField limit={limits.Line} label={t('Seats')} value={part.seats} placeholder="40" onchange={(seats) => editor.patch({ ...part, seats })} />
      <WordField limit={limits.Line} label={t("The button's text")} value={part.label} placeholder={t('email: Sign up')} onchange={(label) => editor.patch({ ...part, label })} />
      <LinkField label={t('Link')} value={part.link} onchange={(link) => editor.patch({ ...part, link })} />
      {#if !part.link}<p class="note">{t('The button shows in the email only when the box has a link.')}</p>{/if}
    </section>
  {/if}
  <section class="group">
    <h3>{t('Appearance')}</h3>
    <ColourField label={t("The frame's colour")} {brand} value={RESOLVED.event(part, look).bc} onchange={(bc) => editor.patch({ ...part, bc })} />
    <ColourField label={t("The button's colour")} {brand} value={RESOLVED.event(part, look).btnBg} onchange={(btnBg) => editor.patch({ ...part, btnBg })} />
  </section>
{:else if part.type === 'quote'}
  <section class="group">
    <h3>{t('Customer quote')}</h3>
    {#if wordy}<WordField limit={limits.Line} label={t('Who said it')} value={part.who} placeholder={t('Name, title')} onchange={(who) => editor.patch({ ...part, who })} />{/if}
    <ColourField label={t("The line's colour")} {brand} value={RESOLVED.quote(part).accent} onchange={(accent) => editor.patch({ ...part, accent })} />
  </section>
{:else if part.type === 'logo'}
  <section class="group">
    <h3>{t('Logo')}</h3>
    <NumberField label={t('Size')} limit={limits.LogoSize} value={part.size} onchange={(size) => editor.patch({ ...part, size })} />
    <Choice label={t('Alignment')} options={ALIGN} value={part.align ?? 'left'} onchange={(align) => editor.patch({ ...part, align })} />
    <Choice label={t('Tone')} options={[{ value: 'dark', label: t('Dark') }, { value: 'light', label: t('Light') }]} value={part.tone ?? 'dark'} onchange={(tone) => editor.patch({ ...part, tone })} />
    <p class="note">{t('The logo comes from the brand.')} <a href={MAIL.brand}>{t('Open Brand')}</a></p>
  </section>
{:else if part.type === 'footer'}
  <section class="group">
    <h3>{t("The footer's text")}</h3>
    <Choice label={t('Alignment')} options={ALIGN} value={part.align ?? 'left'} onchange={(align) => editor.patch({ ...part, align })} />
    <NumberField label={t('Size')} limit={limits.FooterSize} value={part.size} onchange={(size) => editor.patch({ ...part, size })} />
    <ColourField label={t('Colour')} {brand} value={part.color ?? look.textColor} onchange={(color) => editor.patch({ ...part, color })} />
    <p class="note">{t('The sender, the explanation and the link to unsubscribe come from the brand. The link is always there.')} <a href={MAIL.brand}>{t('Open Brand')}</a></p>
  </section>
{/if}

{#if kind.box}
  {const framed = $derived(kind.box === 'frame')}
  <details class="group">
    <summary><Icon name="chevron-right" size="sm" />{framed ? t('Space and background') : t('Space')}</summary>
    <NumberField label={t('Space above')} limit={limits.PartSpace} value={air.pt} onchange={(pt) => editor.patch(withBox(part, { pt }))} />
    <NumberField label={t('Space below')} limit={limits.PartSpace} value={air.pb} onchange={(pb) => editor.patch(withBox(part, { pb }))} />
    <NumberField label={t('Space at the sides')} limit={limits.PartSide} value={box.px ?? 0} onchange={(px) => editor.patch(withBox(part, { px }))} />
    {#if framed}
      <ColourField label={t('Background')} {brand} value={box.bg} onchange={(bg) => editor.patch(withBox(part, { bg }))} onclear={() => editor.patch(withBox(part, { bg: null }))} />
      <NumberField label={t('Frame')} limit={limits.FrameWidth} value={box.bw ?? 0} onchange={(bw) => editor.patch(withBox(part, { bw }))} />
      {#if box.bw}<ColourField label={t("The frame's colour")} {brand} value={box.bc ?? '@ink'} onchange={(bc) => editor.patch(withBox(part, { bc }))} />{/if}
      <NumberField label={t('Rounded corners')} limit={limits.FrameRadius} value={box.br ?? 0} onchange={(br) => editor.patch(withBox(part, { br }))} />
    {/if}
  </details>
{/if}

<script lang="ts">
  import { t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import { initial } from '../ui/initial.ts';
  import Segmented from '../ui/Segmented.svelte';
  import { css } from './css.ts';
  import { type Crop, limits } from './model.ts';
  import { addPicture, pictureUrl } from './store.ts';

  let { whole, crop, onsave, onclose }: { whole: string; crop: Crop | null | undefined; onsave: (cut: { src: string; crop: Crop | null }) => void; onclose: () => void } = $props();

  const url = pictureUrl(initial(() => whole));

  type Format = 'free' | '16:9' | '4:3' | '1:1';

  type Corner = 'nw' | 'ne' | 'sw' | 'se';

  const FORMATS = [
    { value: 'free', label: t('Free') },
    { value: '16:9', label: '16:9' },
    { value: '4:3', label: '4:3' },
    { value: '1:1', label: '1:1' },
  ] as const;

  const THOUSAND = limits.Thousandth.max;

  const LEAST = limits.CropSide.min / THOUSAND;

  const STEP = 0.01;

  const before = initial(() => crop);

  let natural = $state({ w: 0, h: 0 });

  const aspect = $derived(natural.h > 0 ? natural.w / natural.h : 16 / 9);

  let frame = $state(before ? { x: before.x / THOUSAND, y: before.y / THOUSAND, w: before.w / THOUSAND, h: before.h / THOUSAND } : { x: 0, y: 0, w: 1, h: 1 });

  let busy = $state(false);

  let refused = $state('');

  let format = $state<Format>('free');

  let picture = $state<HTMLElement>();

  const locked = $derived(format === 'free' ? undefined : (() => {
    const [wide = 1, high = 1] = format.split(':').map(Number);

    return wide / high / aspect;
  })());

  const clamp = (least: number, value: number, most: number) => Math.max(least, Math.min(value, most));

  function fitted(next: { x: number; y: number; w: number; h: number }, anchor: Corner = 'nw') {
    let w = clamp(LEAST * Math.max(1, locked ?? 1), next.w, 1);
    let h = clamp(LEAST, next.h, 1);

    if (locked !== undefined) {
      h = w / locked;

      if (h > 1) {
        h = 1;
        w = locked;
      }
    }

    const x = clamp(0, anchor.endsWith('w') ? next.x + next.w - w : next.x, 1 - w);
    const y = clamp(0, anchor.startsWith('n') ? next.y + next.h - h : next.y, 1 - h);

    return { x, y, w, h };
  }

  function choose(next: Format) {
    format = next;
    frame = fitted(frame, 'se');
  }

  function resized(corner: Corner, dx: number, dy: number) {
    const west = corner.endsWith('w');
    const north = corner.startsWith('n');

    return fitted({ x: frame.x + (west ? dx : 0), y: frame.y + (north ? dy : 0), w: frame.w + (west ? -dx : dx), h: frame.h + (north ? -dy : dy) }, corner);
  }

  const moved = (dx: number, dy: number) => ({ ...frame, x: clamp(0, frame.x + dx, 1 - frame.w), y: clamp(0, frame.y + dy, 1 - frame.h) });

  function drag(event: PointerEvent, corner?: Corner) {
    if (!picture) return;

    event.preventDefault();
    event.stopPropagation();

    const box = picture.getBoundingClientRect();
    let last = { x: event.clientX, y: event.clientY };

    const move = (now: PointerEvent) => {
      const [dx, dy] = [(now.clientX - last.x) / box.width, (now.clientY - last.y) / box.height];

      last = { x: now.clientX, y: now.clientY };
      frame = corner ? resized(corner, dx, dy) : moved(dx, dy);
    };

    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
    };

    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  }

  function key(event: KeyboardEvent, corner?: Corner) {
    const step = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }[event.key];

    if (!step) return;

    event.preventDefault();
    frame = corner ? resized(corner, step[0] ?? 0, step[1] ?? 0) : moved(step[0] ?? 0, step[1] ?? 0);
  }

  const all = $derived(frame.x === 0 && frame.y === 0 && frame.w === 1 && frame.h === 1);

  async function cut(): Promise<Blob | undefined> {
    try {
      const fetched = await (await fetch(url)).blob();
      const bitmap = await createImageBitmap(fetched);
      const [sx, sy, sw, sh] = [frame.x * bitmap.width, frame.y * bitmap.height, frame.w * bitmap.width, frame.h * bitmap.height].map(Math.round);
      const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, sw ?? 1), height: Math.max(1, sh ?? 1) });

      canvas.getContext('2d')?.drawImage(bitmap, sx ?? 0, sy ?? 0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);

      return (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, fetched.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9))) ?? undefined;
    } catch {
      return undefined;
    }
  }

  async function done() {
    if (all) return onsave({ src: whole, crop: null });

    [busy, refused] = [true, ''];

    const pixels = await cut();
    const kept = pixels ? await addPicture(pixels) : undefined;

    busy = false;

    if (!kept?.ok) {
      refused = kept?.message ?? t('The picture could not be cropped right now. Try again.');

      return;
    }

    const thousandths = (share: number) => Math.round(Math.max(0, Math.min(1, share)) * THOUSAND);

    onsave({ src: kept.body.id, crop: { of: whole, x: thousandths(frame.x), y: thousandths(frame.y), w: thousandths(frame.w), h: thousandths(frame.h) } });
  }

  const share = (value: number) => `${value * 100}%`;

  const NAMES = { nw: t('Top left corner'), ne: t('Top right corner'), sw: t('Bottom left corner'), se: t('Bottom right corner') } as const;
</script>

<Dialog title={t('Crop the picture')} {onclose} wide>
  <p class="lead-line">{t('Drag the frame to move the crop, and the corners to change it. What is outside the frame does not show in the email.')}</p>
  <Segmented label={t('Format')} options={FORMATS} value={format} onchange={choose} />
  <div class="stage">
    <div class="picture" bind:this={picture} style:width="min(100%, calc(var(--crop-height) * {aspect}))" style:aspect-ratio={aspect}>
      <img src={url} alt="" draggable="false" bind:naturalWidth={natural.w} bind:naturalHeight={natural.h} />
      <div class="shade">
        <button type="button" class="frame" aria-label={t('The crop. Move it with the arrow keys.')} onpointerdown={(event) => drag(event)} onkeydown={(event) => key(event)} {@attach css({ left: share(frame.x), top: share(frame.y), width: share(frame.w), height: share(frame.h) })}></button>
      </div>
      {#each ['nw', 'ne', 'sw', 'se'] as const as corner (corner)}
        <button
          type="button"
          class="corner {corner}"
          aria-label={t('{corner}. Change it with the arrow keys.', { corner: NAMES[corner] })}
          onpointerdown={(event) => drag(event, corner)}
          onkeydown={(event) => key(event, corner)}
          {@attach css({ left: share(corner.endsWith('w') ? frame.x : frame.x + frame.w), top: share(corner.startsWith('n') ? frame.y : frame.y + frame.h) })}
        ></button>
      {/each}
    </div>
  </div>
  <div class="button-row">
    <Button variant="ghost" disabled={all} onclick={() => ((format = 'free'), (frame = { x: 0, y: 0, w: 1, h: 1 }))}>{t('The whole picture')}</Button>
    {#if refused !== ''}<span class="refusal" role="alert">{refused}</span>{/if}
    <span class="grow"></span>
    <Button onclick={onclose}>{t('Cancel')}</Button>
    <Button variant="primary" disabled={busy} onclick={() => void done()}>{busy ? t('Cropping …') : t('Done')}</Button>
  </div>
</Dialog>

<style>
  .stage {
    display: grid;
    place-items: center;
    padding: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--bg-app);
  }

  .picture {
    position: relative;
    touch-action: none;
    user-select: none;
  }

  .picture img {
    display: block;
    width: 100%;
    height: 100%;
  }

  .frame {
    position: absolute;
    padding: 0;
    border: var(--line-accent) solid var(--text-on-accent);
    background: none;
    box-shadow: 0 0 0 100vmax var(--scrim);
    cursor: move;
  }

  .shade {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }

  .frame:focus-visible {
    border-color: var(--accent);
    border-radius: 0;
    box-shadow: 0 0 0 100vmax var(--scrim);
  }

  .corner {
    position: absolute;
    width: var(--icon-md);
    height: var(--icon-md);
    margin: calc(var(--icon-md) / -2) 0 0 calc(var(--icon-md) / -2);
    padding: 0;
    border: var(--line-accent) solid var(--accent);
    border-radius: var(--radius-full);
    background: var(--text-on-accent);
  }

  .corner:focus-visible {
    border-radius: var(--radius-full);
  }

  .nw,
  .se {
    cursor: nwse-resize;
  }

  .ne,
  .sw {
    cursor: nesw-resize;
  }
</style>

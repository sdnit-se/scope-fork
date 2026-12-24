<script lang="ts">
  import { t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Icon from '../ui/Icon.svelte';
  import type { IconName } from '../ui/icons.ts';
  import MenuButton from '../ui/MenuButton.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import { css } from './css.ts';
  import { TWELFTHS, bodyOf, fixed, held, locate, lookOf, patchPart, percentages, placePart, ratioWithLineAt, roleOf, sectionOf, setRatio, sharesOf, unset } from './document.ts';
  import { type Landing, type Mark, type Measured, REST, landingFor, measure, sameTarget } from './drag.ts';
  import type { Editor, Fresh } from './editor.svelte.ts';
  import EmailView from './EmailView.svelte';
  import { say } from './fit.ts';
  import { MOBILE } from './look.ts';
  import { KINDS, newPart } from './kinds.ts';
  import { type Part, type Section, limits } from './model.ts';
  import { addPicture, prepared } from './store.ts';
  import TextTools from './TextTools.svelte';

  let { editor, followers = 0, onrefused }: { editor: Editor; followers?: number; onrefused: (message: string) => void } = $props();

  const doc = $derived(editor.doc);

  const selectedPart = $derived(editor.selection.layer === 'part' ? editor.selection.part : undefined);

  let scroller = $state<HTMLElement>();

  let inner = $state<HTMLElement>();

  let email = $state<HTMLElement>();

  let tools = $state<TextTools>();

  let room = $state(0);

  let chosen = $state<number>();

  const ROOMY = 1100;

  const zoom = $derived(chosen ?? (room >= ROOMY ? 1.25 : 1));

  const width = $derived(editor.mobile ? MOBILE.width : lookOf(doc).page.width);

  type Carried = { part: Part } | { section: Section } | { fresh: Fresh };

  let ghost = $state.raw<{ x: number; y: number; label: string; icon: IconName }>();

  let mark = $state.raw<Mark>();

  let carried = $state<string>();

  let letGo = Number.NEGATIVE_INFINITY;

  const START = 5;

  const SCROLL_BAND = 56;

  const SCROLL_STEP = 8;

  const ROOM = { section: 'translateY(10px)', part: 'translateY(8px)', before: 'translateX(-7px)', after: 'translateX(7px)' } as const;

  export function carry(event: PointerEvent, what: Carried, label: string, icon: IconName): void {
    if (event.button !== 0 || !scroller || !inner || !email) return;

    const [canvas, content, drawn] = [scroller, inner, email];
    const start = { x: event.clientX, y: event.clientY };
    const carries = 'part' in what || ('fresh' in what && what.fresh.kind === 'part') ? 'part' : 'section';
    let last = { x: event.clientX, y: event.clientY };
    let measured: Measured | undefined;
    let landing: Landing | undefined;
    let frame = 0;
    let resting: ReturnType<typeof setTimeout> | undefined;
    let anchor = start;
    let shifted: HTMLElement[] = [];

    const settleBack = () => {
      for (const element of shifted) element.style.removeProperty('transform');

      shifted = [];
    };

    const shift = (element: Element | undefined, by: string) => {
      if (!(element instanceof HTMLElement)) return;

      element.style.setProperty('transform', by);
      shifted.push(element);
    };

    const makeRoom = (at: Landing) => {
      const sections = Array.from(drawn.querySelectorAll('.em-sec'));
      const target = at.target;

      settleBack();

      if (target.at === 'section') {
        for (const section of sections.slice(target.index)) shift(section, ROOM.section);

        return;
      }

      const columns = Array.from(drawn.querySelectorAll(`[data-sec="${target.section}"] .em-col`));

      if (target.at === 'side') for (const [index, column] of columns.entries()) shift(column, index >= target.column ? ROOM.after : ROOM.before);
      else for (const part of Array.from(columns[target.column]?.querySelectorAll(':scope > .em-part') ?? []).slice(target.index)) shift(part, ROOM.part);
    };

    const aim = () => {
      const box = canvas.getBoundingClientRect();
      const origin = content.getBoundingClientRect();
      const over = last.x >= box.left && last.x <= box.right && last.y >= box.top && last.y <= box.bottom;
      const next = over && measured ? landingFor(editor.doc, measured, carries, last.x - origin.left, last.y - origin.top, editor.mobile) : undefined;
      const moved = Math.hypot(last.x - anchor.x, last.y - anchor.y) > REST.within;

      const elsewhere = !sameTarget(next?.target, landing?.target);

      if (elsewhere) settleBack();

      landing = next;
      mark = next?.mark;

      if (!elsewhere && !moved) return;

      anchor = last;
      clearTimeout(resting);
      resting = setTimeout(() => landing && makeRoom(landing), REST.for);
    };

    const scroll = () => {
      const box = canvas.getBoundingClientRect();
      const way = last.y < box.top + SCROLL_BAND ? -1 : last.y > box.bottom - SCROLL_BAND ? 1 : 0;

      if (way !== 0 && last.x > box.left && last.x < box.right) {
        canvas.scrollTop += way * SCROLL_STEP;
        aim();
      }

      frame = requestAnimationFrame(scroll);
    };

    const begin = () => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

      getSelection()?.removeAllRanges();
      measured = measure(drawn, content.getBoundingClientRect());
      carried = 'part' in what ? what.part.id : 'section' in what ? what.section.id : '';
      frame = requestAnimationFrame(scroll);
    };

    const move = (now: PointerEvent) => {
      last = { x: now.clientX, y: now.clientY };

      if (carried === undefined) {
        if (Math.hypot(last.x - start.x, last.y - start.y) < START) return;

        begin();
      }

      ghost = { x: last.x + 12, y: last.y + 10, label, icon };
      aim();
    };

    const end = (drop: boolean) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('keydown', key, true);
      cancelAnimationFrame(frame);
      clearTimeout(resting);
      settleBack();

      const was = carried !== undefined;

      ghost = undefined;
      mark = undefined;
      carried = undefined;

      if (!was) return;

      letGo = performance.now();

      if (drop && landing) editor.land('fresh' in what ? editor.make(what.fresh) : what, landing.target, 'fresh' in what);
    };

    const up = () => end(true);

    const key = (pressed: KeyboardEvent) => {
      if (pressed.key !== 'Escape') return;

      pressed.preventDefault();
      pressed.stopPropagation();
      end(false);
    };

    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('keydown', key, true);
  }

  export function add(what: Fresh): void {
    if (performance.now() - letGo > 300) editor.add(what);
  }

  function press(event: PointerEvent) {
    const target = event.target;

    if (event.button !== 0 || !(target instanceof Element) || target.closest('.subject, .about, .lines')) return;

    const part = locate(doc, target.closest<HTMLElement>('[data-part]')?.dataset.part ?? '');
    const section = sectionOf(doc, target.closest<HTMLElement>('[data-sec]')?.dataset.sec ?? '');

    if (part && !fixed(doc, part.section.id)) {
      const writing = target.closest('[contenteditable="true"]');

      editor.select({ layer: 'part', section: part.section.id, part: part.part.id });

      if ((writing === null || writing !== document.activeElement) && part.part.type !== 'footer') carry(event, { part: part.part }, KINDS[part.part.type].name, KINDS[part.part.type].icon);
    } else if (section) {
      editor.select({ layer: 'section', section: section.id });

      if (roleOf(doc, section.id) === 'body') carry(event, { section }, t('Section'), 'layout-rows');
    } else {
      editor.select({ layer: 'page' });
    }
  }

  function click(event: MouseEvent) {
    const target = event.target;

    if (!(target instanceof Element)) return;

    if (target.closest('.em a')) event.preventDefault();

    const field = target.closest('.em-field');

    if (field?.closest('[contenteditable="true"]')) tools?.openField(field);
  }

  const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;

  async function dropFile(event: DragEvent) {
    const file = event.dataTransfer?.files[0];

    if (!file?.type.startsWith('image/') || !inner || !email) return;

    event.preventDefault();

    const onto = locate(doc, (event.target instanceof Element ? event.target.closest<HTMLElement>('[data-type="image"]') : null)?.dataset.part ?? '');
    const origin = inner.getBoundingClientRect();
    const measured = measure(email, origin);
    const landing = measured && landingFor(doc, measured, 'part', event.clientX - origin.left, event.clientY - origin.top, editor.mobile);
    const some = '0'.repeat(64);
    const refusal = held(onto?.part.type === 'image' && !fixed(doc, onto.section.id) ? patchPart(doc, { ...onto.part, src: some }) : landing ? placePart(doc, newPart('image', { src: some }), landing.target) : doc);

    if (!refusal.ok) return onrefused(refusal.why);

    const ready = await prepared(file);
    const picture = ready ? await addPicture(ready, file.name) : undefined;

    if (!picture?.ok) return onrefused(picture ? picture.message : t('The file could not be read as a picture.'));

    const now = locate(editor.doc, onto?.part.id ?? '');

    if (now?.part.type === 'image' && !fixed(editor.doc, now.section.id)) editor.patch({ ...unset(now.part, ['crop']), src: picture.body.id }, `picture:${now.part.id}`);
    else if (landing) editor.land(editor.make({ kind: 'part', type: 'image', values: { src: picture.body.id } }), landing.target);
  }

  type Line = { section: string; line: number; x: number; y: number; h: number; left: number; span: number; ratio: readonly number[] };

  let lines = $state.raw<Line[]>([]);

  let dragging = $state.raw<{ line: Line; x: number; ratio: readonly number[] }>();

  function measureLines(content: HTMLElement) {
    const section = editor.section;

    if (!section || section.cols.length < 2 || editor.mobile || fixed(doc, section.id)) return void (lines = []);

    const columns = Array.from(content.querySelectorAll(`[data-sec="${section.id}"] .em-col`));

    const watch = new ResizeObserver(() => {
      const origin = content.getBoundingClientRect();
      const boxes = columns.map((column) => column.getBoundingClientRect());
      const top = Math.min(...boxes.map((box) => box.top));
      const bottom = Math.max(...boxes.map((box) => box.bottom));
      const left = boxes[0]?.left ?? 0;
      const span = (boxes.at(-1)?.right ?? 0) - left;

      lines = boxes.slice(1).map((box, at) => ({ section: section.id, line: at + 1, x: ((boxes[at]?.right ?? 0) + box.left) / 2 - origin.left, y: top - origin.top, h: bottom - top, left, span, ratio: sharesOf(section) }));
    });

    for (const each of [content, ...columns]) watch.observe(each);

    return () => watch.disconnect();
  }

  const shareBefore = (ratio: readonly number[], line: number) => ratio.slice(0, line).reduce((all, one) => all + one, 0) / ratio.reduce((all, one) => all + one, 0);

  function ratioNow(at: Line) {
    const section = sectionOf(editor.doc, at.section);

    return section ? sharesOf(section) : at.ratio;
  }

  function moveLine(at: Line, share: number) {
    const next = setRatio(editor.doc, at.section, ratioWithLineAt(ratioNow(at), at.line, share));
    const stop = editor.misfit(next);

    if (stop) editor.said = { words: say(stop, 'line'), list: false };
    else editor.change(next, `ratio:${at.section}`);
  }

  function dragLine(event: PointerEvent, at: Line) {
    event.preventDefault();
    event.stopPropagation();

    const move = (now: PointerEvent) => {
      moveLine(at, (now.clientX - at.left) / at.span);
      dragging = { line: at, x: now.clientX, ratio: ratioNow(at) };
    };

    const up = () => {
      dragging = undefined;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
    };

    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  }

  function keyLine(event: KeyboardEvent, at: Line) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];

    if (step === undefined) return;

    event.preventDefault();
    moveLine(at, shareBefore(ratioNow(at), at.line) + step / TWELFTHS);
  }
</script>

<section class="middle" aria-label={t('The email')}>
  <div class="flow-bar small">
    <div class="start">
      <Button variant="ghost" size="small" icon="arrow-back-up" disabled={!editor.canUndo} onclick={() => editor.undo()}>{t('Undo')}</Button>
      <Button variant="ghost" size="small" icon="arrow-forward-up" disabled={!editor.canRedo} onclick={() => editor.redo()}>{t('Redo')}</Button>
    </div>
    {#if editor.said && !editor.said.list}<p class="said hint" aria-live="polite">{editor.said.words}</p>{:else}<TextTools bind:this={tools} part={selectedPart} brand={editor.brand} />{/if}
    <div class="end">
      {#if room >= 900}
        <MenuButton label={t('Screen size')} options={[{ value: '1', label: '100 %' }, { value: '1.25', label: '125 %' }, { value: '1.5', label: '150 %' }]} value={String(zoom)} onchange={(value) => (chosen = Number(value))} />
      {/if}
      <Segmented
        label={t('Show as')}
        options={[
          { value: 'dator', label: t('Computer'), icon: 'device-desktop' },
          { value: 'mobil', label: t('Mobile'), icon: 'device-mobile' },
        ]}
        value={editor.device}
        onchange={(device) => (editor.device = device)}
      />
    </div>
  </div>
  <div class="canvas" bind:this={scroller} bind:clientWidth={room} ondragover={(event) => hasFiles(event) && event.preventDefault()} ondrop={(event) => void dropFile(event)} role="presentation">
    <div class={['inner', { carrying: carried !== undefined }]} bind:this={inner} onpointerdown={press} onclick={click} role="presentation" {@attach measureLines}>
      {#if editor.misfits[0]}<p class="note" style:width="{(width + 40) * zoom}px"><Icon name="info-circle" /><span>{say(editor.misfits[0], 'stored')}</span></p>{/if}
      {#if doc.kind === 'design'}
        <p class="note" style:width="{(width + 40) * zoom}px">
          <Icon name="info-circle" />
          <span>{t('A design has no words. The text and pictures here are examples and never go with the emails.')} {followers === 0 ? t('No draft follows the design yet.') : t('{count} drafts follow the design and change when you change it here.', { count: followers })}</span>
        </p>
      {:else}
        <div class="subject" style:width="{(width + 40) * zoom}px">
          <label><span>{t('Subject')}</span><input value={doc.content.subject} maxlength={limits.FieldLine.max} placeholder={t('What the recipient sees first')} oninput={(event) => editor.change({ ...doc, content: { ...doc.content, subject: event.currentTarget.value } }, 'doc:subject')} /></label>
          <label><span>{t('Preview text')}</span><input value={doc.content.preheader} maxlength={limits.FieldLine.max} placeholder={t('The line shown after the subject in the inbox')} oninput={(event) => editor.change({ ...doc, content: { ...doc.content, preheader: event.currentTarget.value } }, 'doc:preheader')} /></label>
        </div>
      {/if}
      <div class="email" bind:this={email} style:zoom>
        <EmailView
          look={lookOf(doc)}
          body={bodyOf(doc)}
          drawing={{
            page: lookOf(doc).page,
            brand: editor.brand,
            kind: doc.kind,
            mode: 'edit',
            mobile: editor.mobile,
            standIn: doc.kind === 'design',
            selection: editor.selection,
            misfits: editor.misfits.map((one) => one.part.id),
            carried,
            change: (part, group) => editor.patch(part, group),
            pick: (selection) => editor.select(selection),
            undo: () => editor.undo(),
            redo: () => editor.redo(),
          }}
        />
      </div>
      <div class="lines as-measured">
        {#each lines as at (at.line)}
          <div
            class={['between', { on: dragging?.line.line === at.line }]}
            role="slider"
            tabindex="0"
            aria-orientation="horizontal"
            aria-label={t('The line between column {left} and {right}. Move it with the left and right arrows.', { left: at.line, right: at.line + 1 })}
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={Math.round(shareBefore(at.ratio, at.line) * 100)}
            onpointerdown={(event) => dragLine(event, at)}
            onkeydown={(event) => keyLine(event, at)}
            {@attach css({ left: `${at.x}px`, top: `${at.y}px`, height: `${at.h}px` })}
          ></div>
        {/each}
        {#if dragging}
          {const origin = $derived(inner?.getBoundingClientRect())}
          <div class="shares" {@attach css({ left: `${dragging.x - (origin?.left ?? 0)}px`, top: `${dragging.line.y - 30}px` })}>{percentages(dragging.ratio).map((share) => `${share} %`).join(' · ')}</div>
        {/if}
      </div>
      <div class="marks as-measured" aria-hidden="true">
        {#if mark?.kind === 'line'}
          <div class="mark flat" {@attach css({ left: `${mark.x}px`, top: `${mark.y - 1.5}px`, width: `${mark.w}px` })}>{#if mark.label}<span>{mark.label}</span>{/if}</div>
        {:else if mark?.kind === 'bar'}
          <div class="mark tall" {@attach css({ left: `${mark.x - 1.5}px`, top: `${mark.y}px`, height: `${mark.h}px` })}><span>{mark.label}</span></div>
        {:else if mark?.kind === 'box'}
          <div class="mark box" {@attach css({ left: `${mark.rect.x}px`, top: `${mark.rect.y}px`, width: `${mark.rect.w}px`, height: `${mark.rect.h}px` })}></div>
        {/if}
      </div>
    </div>
  </div>
</section>

{#if ghost}
  <div class="ghost as-measured" popover="manual" {@attach (one) => one.showPopover()} style:transform="translate({ghost.x}px, {ghost.y}px)" aria-hidden="true"><Icon name={ghost.icon} />{ghost.label}</div>
{/if}

<style>
  .middle {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .start,
  .end {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-half);
  }

  .end {
    justify-content: flex-end;
    gap: var(--space-2);
  }

  .canvas {
    flex: 1;
    min-height: 0;
    overflow: auto;
    background: var(--bg-app);
  }

  .inner {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: safe center;
    min-height: 100%;
    padding: var(--space-3) 0 var(--space-7);
  }

  .inner.carrying {
    cursor: grabbing;
    user-select: none;
  }

  .subject,
  .note {
    flex: none;
    max-width: calc(100% - var(--space-5));
    margin: 0 0 var(--space-3);
    border-radius: var(--radius-lg);
  }

  .subject {
    display: grid;
    overflow: hidden;
    border: var(--line) solid var(--border);
    background: var(--bg-surface);
  }

  .subject label {
    display: grid;
    grid-template-columns: var(--label-width) minmax(0, 1fr);
    align-items: center;
    height: var(--control-height);
    padding: 0 var(--space-3);
  }

  .subject label + label {
    border-top: var(--line) solid var(--border);
  }

  .subject span {
    color: var(--text-tertiary);
    font-size: var(--text-sm);
  }

  .subject input {
    height: 100%;
    border: 0;
    outline: 0;
    background: none;
    box-shadow: none;
    color: var(--text);
    font: inherit;
    font-size: var(--text-sm);
  }

  .subject label:first-child input {
    font-weight: var(--weight-medium);
  }

  .subject label:focus-within {
    background: var(--accent-subtle);
  }

  .note {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    background: var(--hue-7-bg);
    color: var(--hue-7-ink);
    font-size: var(--text-sm);
    line-height: 1.4;
  }

  .email {
    flex: none;
  }

  .lines,
  .marks {
    position: absolute;
    top: 0;
    left: 0;
    width: 0;
    height: 0;
  }

  .between {
    position: absolute;
    z-index: 4;
    width: var(--icon-sm);
    margin-left: calc(var(--icon-sm) / -2);
    cursor: col-resize;
    touch-action: none;
  }

  .between::before {
    position: absolute;
    top: 0;
    bottom: 0;
    left: calc(50% - var(--line));
    width: var(--line-accent);
    border-radius: var(--line);
    background: var(--accent);
    opacity: 0.35;
    content: '';
  }

  .between::after {
    position: absolute;
    top: calc(50% - var(--icon-sm));
    left: calc(50% - var(--space-1));
    width: var(--space-2);
    height: var(--avatar-md);
    border-radius: var(--radius-sm);
    background: var(--accent);
    box-shadow: 0 0 0 var(--line-accent) var(--text-on-accent);
    content: '';
  }

  .between:hover::before,
  .between.on::before,
  .between:focus-visible::before {
    opacity: 1;
  }

  .shares {
    position: absolute;
    z-index: 6;
    padding: var(--space-half) var(--space-2);
    border-radius: var(--radius-md);
    background: var(--bg-inverse);
    color: var(--bg-surface);
    font-size: var(--text-xs);
    font-weight: var(--weight-medium);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    transform: translateX(-50%);
  }

  .said {
    flex: 2 1 0;
    text-align: center;
    line-height: 1.4;
  }

  .mark {
    position: absolute;
    z-index: 6;
    border-radius: var(--space-half);
    background: var(--accent);
    box-shadow: 0 0 0 var(--line-accent) var(--accent-subtle);
    pointer-events: none;
  }

  .mark.flat {
    height: var(--ring);
  }

  .mark.tall {
    width: var(--ring);
  }

  .mark.box {
    border: var(--line-accent) solid var(--accent);
    border-radius: var(--radius-md);
    background: var(--accent-subtle);
    box-shadow: none;
    opacity: 0.7;
  }

  .mark span {
    position: absolute;
    top: 50%;
    left: 50%;
    padding: var(--space-half) var(--space-2);
    border-radius: var(--radius-sm);
    background: var(--accent);
    color: var(--text-on-accent);
    font-size: var(--text-2xs);
    font-weight: var(--weight-semibold);
    line-height: 1.4;
    white-space: nowrap;
    transform: translate(-50%, -50%);
  }

  .ghost {
    position: fixed;
    inset: 0 auto auto 0;
    margin: 0;
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--control-height);
    padding: 0 var(--space-3);
    border: var(--line) solid var(--border-strong);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    box-shadow: var(--shadow-lg);
    color: var(--text);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    pointer-events: none;
  }

  .ghost :global(.icon) {
    color: var(--accent-text);
  }
</style>

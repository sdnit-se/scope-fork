<script lang="ts">
  import type { Snippet } from 'svelte';

  let { label, children, onclose, end = false }: { label: string; children: Snippet<[() => void]>; onclose?: (() => void) | undefined; end?: boolean } = $props();

  let panel = $state<HTMLElement>();

  let anchor = $state<Element>();

  const GAP = 6;

  const EDGE = 8;

  function place(at: Element, floating: HTMLElement) {
    // What the browser measures counts how large somebody wants the program to be, and what a style says does not. How large that is is measured
    // too, since only some browsers say it.
    const { offsetWidth: width, offsetHeight: height } = floating;
    const [zoom, box] = [floating.getBoundingClientRect().width / width || 1, at.getBoundingClientRect()];
    const [from, screen] = [{ left: box.left / zoom, right: box.right / zoom, top: box.top / zoom, bottom: box.bottom / zoom }, { width: innerWidth / zoom, height: innerHeight / zoom }];
    const below = from.bottom + GAP;
    const top = below + height > screen.height - EDGE ? Math.max(EDGE, from.top - height - GAP) : below;
    const left = Math.max(EDGE, Math.min(end ? from.right - width : from.left, screen.width - width - EDGE));

    floating.style.setProperty('left', `${left}px`);
    floating.style.setProperty('top', `${top}px`);
  }

  export function close() {
    if (!anchor) return;

    const opener = anchor;

    anchor = undefined;
    panel?.hidePopover();

    if (opener instanceof HTMLElement && panel?.contains(document.activeElement)) opener.focus();

    onclose?.();
  }

  export function toggle(at: Element) {
    if (anchor === at) return close();

    anchor = at;
  }

  function opened(floating: HTMLElement) {
    const opener = anchor;

    if (!opener) return;

    floating.showPopover();
    place(opener, floating);
    floating.querySelector<HTMLElement>('[data-focus]')?.focus();

    const elsewhere = (event: PointerEvent) => {
      if (event.target instanceof Node && !floating.contains(event.target) && !opener.contains(event.target)) close();
    };

    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;

      event.preventDefault();
      event.stopPropagation();
      close();
    };

    document.addEventListener('pointerdown', elsewhere, true);
    document.addEventListener('keydown', escape, true);

    return () => {
      document.removeEventListener('pointerdown', elsewhere, true);
      document.removeEventListener('keydown', escape, true);
    };
  }
</script>

{#if anchor}
  <div bind:this={panel} class="popover" popover="manual" role="dialog" aria-label={label} {@attach opened}>
    {@render children(close)}
  </div>
{/if}

<style>
  .popover {
    position: fixed;
    inset: auto;
    max-height: var(--popover-height);
    margin: 0;
    padding: var(--space-1);
    overflow: auto;
    border: var(--line) solid var(--border-strong);
    border-radius: var(--radius-lg);
    background: var(--bg-surface);
    box-shadow: var(--shadow-lg);
    color: var(--text);
  }
</style>

<script lang="ts">
  import EmailView from './EmailView.svelte';
  import type { Brand, Look, Section } from './model.ts';

  let { look, body, brand, width, height, whole = false, bare = false }: { look: Look; body: readonly Section[]; brand: Brand; width: number; height: number; whole?: boolean; bare?: boolean } = $props();

  const scale = $derived(width / look.page.width);

  let full = $state(0);

  function measure(drawn: HTMLElement) {
    const email = drawn.querySelector('.em-body');

    if (!whole || !(email instanceof HTMLElement)) return;

    const watch = new ResizeObserver(() => (full = email.offsetHeight));

    watch.observe(email);

    return () => watch.disconnect();
  }
</script>

<div class="em-thumb" style:width="{width}px" style:height="{whole && full > 0 ? Math.min(height, Math.round(full * scale)) : height}px" aria-hidden="true" inert>
  <div class="em-thumb-in" {@attach measure} style:width="{look.page.width}px" style:transform="scale({scale})">
    <EmailView {look} {body} {bare} drawing={{ page: look.page, brand, kind: 'design', mode: 'static', mobile: false, standIn: true }} />
  </div>
</div>

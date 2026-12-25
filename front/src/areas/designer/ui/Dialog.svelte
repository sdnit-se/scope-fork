<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';

  let { title, onclose, children, wide = false }: { title: string; onclose: () => void; children: Snippet; wide?: boolean } = $props();

  const shown: Attachment<HTMLDialogElement> = (dialog) => {
    let pressed: EventTarget | null = null;

    const press = (event: PointerEvent) => (pressed = event.target);

    // Whoever marks words or drags a corner may let go beside it, and that is no press there.
    const beside = (event: MouseEvent) => {
      if (event.target === dialog && pressed === dialog) dialog.close();
    };

    dialog.showModal();
    dialog.addEventListener('pointerdown', press, true);
    dialog.addEventListener('click', beside);

    return () => {
      dialog.removeEventListener('pointerdown', press, true);
      dialog.removeEventListener('click', beside);
      dialog.close();
    };
  };
</script>

<dialog class={{ wide }} aria-label={title} {onclose} {@attach shown}>
  <div class="body">
    <h2>{title}</h2>
    {@render children()}
  </div>
</dialog>

<style>
  dialog {
    width: min(var(--dialog-width), calc(100vw / var(--t-zoom, 1) - var(--space-6)));
    max-height: calc(100vh / var(--t-zoom, 1) - var(--space-6));
    padding: 0;
    border: 0;
    border-radius: var(--radius-lg);
    background: var(--bg-surface);
    box-shadow: var(--shadow-lg);
    color: var(--text);
  }

  dialog.wide {
    width: min(var(--dialog-width-wide), calc(100vw / var(--t-zoom, 1) - var(--space-6)));
  }

  dialog::backdrop {
    background: var(--scrim);
  }

  .body {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-5);
  }

  h2 {
    margin: 0;
    font-size: var(--text-lg);
    font-weight: var(--weight-semibold);
  }
</style>

import { mount, unmount } from 'svelte';

import App from './App.svelte';
import { type Go, startRouting } from './lib/router.svelte.ts';

export { renamed } from './lib/route.ts';
export { arrive } from './lib/router.svelte.ts';

/** A letter that somebody types here is no shortcut to anything around these screens. */
const keepLetters = (event: KeyboardEvent) => {
  const { target, key, ctrlKey, metaKey, altKey } = event;
  const types = target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

  if (types && key.length === 1 && !ctrlKey && !metaKey && !altKey) event.stopPropagation();
};

/** Shows the designer in an element of the page. What it gives back takes it away again. */
export const show = (target: HTMLElement, member: string, go: Go): (() => void) => {
  const stop = startRouting(target, go);
  const app = mount(App, { target, props: { member } });

  // After Svelte's own, which listen on the same element.
  target.addEventListener('keydown', keepLetters);

  return () => {
    target.removeEventListener('keydown', keepLetters);
    stop();
    void unmount(app);
  };
};

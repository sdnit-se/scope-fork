import type { Attachment } from 'svelte/attachments';

import { type Route, parseRoute } from './route.ts';

/** How the page around these screens goes to an address. */
export type Go = { to: (address: string, replace: boolean) => void; back: () => void };

type Router = { route: Route; cameFrom: Route | undefined };

export const router: Router = $state({ route: { screen: 'unknown' }, cameFrom: undefined });

let go: Go = { to: () => {}, back: () => {} };

let path = '';

const leftAt = new Map<string, number>();

let area: HTMLElement | undefined;

let returning = false;

/** Keeps where an area was scrolled to, for whoever goes back to it. */
export const keepsPlace: Attachment<HTMLElement> = (element) => {
  area = element;

  if (returning) element.scrollTop = leftAt.get(path) ?? 0;

  returning = false;

  return () => {
    if (area === element) area = undefined;
  };
};

/** Shows the page of an address. `back` says that somebody went back to it, or forward. */
export function arrive(address: string, back: boolean): void {
  if (path !== address) {
    router.cameFrom = back || path === '' ? undefined : router.route;
    [path, returning] = [address, back];
    router.route = parseRoute(address);
  }
}

export function navigate(address: string, replace = false): void {
  leftAt.set(path, area?.scrollTop ?? 0);
  go.to(address, replace);
}

export function leave(address: string): void {
  if (router.cameFrom) go.back();
  else navigate(address);
}

/** Links in here lead on within the page. */
export function startRouting(within: HTMLElement, how: Go): () => void {
  const follow = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;

    if (!(link instanceof HTMLAnchorElement) || link.target !== '' || link.hasAttribute('download') || link.origin !== location.origin) return;

    event.preventDefault();
    navigate(link.pathname + link.search);
  };

  go = how;
  within.addEventListener('click', follow);

  return () => {
    within.removeEventListener('click', follow);
    path = '';
  };
}

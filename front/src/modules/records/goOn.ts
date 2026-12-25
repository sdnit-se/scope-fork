import { keepTyped } from '@/records/keepTyped';

/**
 * Goes on with Tab from a field of a record to the one that stands after it on the page or the card, or before it, and opens that. Whoever
 * types on does not wait for it. From what is no such field, such as the name at the top, it goes to the first.
 */
export const goOn = (from: Element | null, record: string, isBack = false) => {
  const page =
    from?.closest('[data-page-of], [data-card]') ??
    document.querySelector(`[data-page-of="${record}"]`);
  const all = [
    ...(page?.querySelectorAll<HTMLElement>(`[data-writes="${record}"]`) ?? []),
  ];
  const next = all[all.indexOf(from as HTMLElement) + (isBack ? -1 : 1)];
  if (next === undefined) return;
  const endTyped = keepTyped('', true);
  // The one that is left closes first.
  setTimeout(() => {
    next.scrollIntoView?.({ block: 'nearest' });
    next.click();
    // It has opened by then, and keeps what is typed itself while its box is fetched. A list of addresses has none, and hears keys as it is.
    setTimeout(() => endTyped(true));
  });
};

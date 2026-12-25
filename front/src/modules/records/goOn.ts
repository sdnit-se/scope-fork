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
  const end = keepTyped('', true);
  // The one that is left closes first.
  setTimeout(() => {
    next.scrollIntoView?.({ block: 'nearest' });
    next.click();
    // It is open by then, or keeps for itself what is typed until it has been fetched.
    setTimeout(() => end(true));
  });
};

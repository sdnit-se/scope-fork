import { type ScopeListWindow } from '@/scope-list/hooks/useScopeListFocus';

// Client sizes exclude scrollbars, but unlike the sticky cells' rectangles they aren't scaled.
export const isScopeListTargetVisible = (
  { scroller, isSelecting }: ScopeListWindow,
  target: HTMLElement,
) => {
  const row = target.closest('[data-scope-list-row]');
  const header = scroller.querySelector('[data-scope-list-header]');
  if (!row || !header || !scroller.contains(target)) return false;

  const box = scroller.getBoundingClientRect();
  const scaleX = scroller.offsetWidth ? box.width / scroller.offsetWidth : 1;
  const scaleY = scroller.offsetHeight ? box.height / scroller.offsetHeight : 1;
  const right = box.left + scroller.clientWidth * scaleX;
  const footer = scroller.querySelector('[data-scope-list-footer]');
  const bottom =
    footer?.getBoundingClientRect().top ??
    box.top + scroller.clientHeight * scaleY;
  const first = Number(isSelecting);
  const frozen =
    target === row.children[first]
      ? header.children[first]?.previousElementSibling
      : header.children[first];
  const left =
    target === row
      ? box.left
      : (frozen?.getBoundingClientRect().right ?? box.left);
  const top = header.getBoundingClientRect().bottom;
  const rect = target.getBoundingClientRect();

  return (
    Math.max(rect.left, left) < Math.min(rect.right, right) &&
    Math.max(rect.top, top) < Math.min(rect.bottom, bottom)
  );
};

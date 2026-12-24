import { useEffect, useState } from 'react';
import { Tooltip } from 'twenty-ui/primitives/surfaces';

const overflows = (one: Element) => one.scrollWidth > one.clientWidth;

/** Says in full what a cell has no room for, while the pointer rests on it. */
export const Tip = ({ within }: { within: HTMLElement }) => {
  const [cell, setCell] = useState<HTMLElement>();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hide = () => {
      clearTimeout(timer);
      setCell(undefined);
    };
    const show = ({ pointerType, target }: PointerEvent) => {
      const over = (target as HTMLElement).closest<HTMLElement>('[data-cell]');
      if (pointerType === 'touch' || !over) return;
      clearTimeout(timer);
      timer = setTimeout(() => over.matches(':hover') && [over, ...over.querySelectorAll('*')].some(overflows) && setCell(over), 500);
    };
    const stop = new AbortController();
    within.addEventListener('pointerover', show, stop);
    for (const event of ['pointerout', 'pointerdown', 'scroll']) within.addEventListener(event, hide, stop);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [within]);

  if (!cell?.isConnected) return null;
  const labels = [...cell.querySelectorAll<HTMLElement>('[data-label]')].map(({ textContent }) => textContent).join(', ');
  return (
    <Tooltip.Root open onOpenChange={(open) => !open && setCell(undefined)}>
      <Tooltip.Portal>
        <Tooltip.Positioner anchor={cell} side="bottom" sideOffset={5}>
          <Tooltip.Popup>
            <Tooltip.Body>{labels || cell.textContent}</Tooltip.Body>
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
};

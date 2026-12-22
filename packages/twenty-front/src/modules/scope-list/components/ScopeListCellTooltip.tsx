import { useEffect, useState } from 'react';
import { doNotTranslate } from 'twenty-shared/i18n';
import { isDefined } from 'twenty-shared/utils';
import { Tooltip } from 'twenty-ui/primitives/surfaces';

const overflows = (element: Element) =>
  element.scrollWidth > element.clientWidth ||
  element.scrollHeight > element.clientHeight;

export const ScopeListCellTooltip = ({
  scroller,
}: {
  scroller: HTMLElement;
}) => {
  const [anchor, setAnchor] = useState<HTMLElement>();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const hide = () => {
      clearTimeout(timer);
      setAnchor(undefined);
    };
    const show = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || !(event.target instanceof Element))
        return;
      const cell = event.target.closest<HTMLElement>(
        doNotTranslate('[data-scope-list-row] > div'),
      );
      if (!cell) return;

      timer = setTimeout(() => {
        if (
          cell.matches(':hover') &&
          (overflows(cell) ||
            Array.from(cell.querySelectorAll('*')).some(overflows))
        ) {
          setAnchor(cell);
        }
      }, 500);
    };

    scroller.addEventListener('pointerover', show);
    scroller.addEventListener('pointerout', hide);
    scroller.addEventListener('pointerdown', hide);
    scroller.addEventListener('scroll', hide);
    return () => {
      clearTimeout(timer);
      scroller.removeEventListener('pointerover', show);
      scroller.removeEventListener('pointerout', hide);
      scroller.removeEventListener('pointerdown', hide);
      scroller.removeEventListener('scroll', hide);
    };
  }, [scroller]);

  if (!isDefined(anchor) || !anchor.isConnected) return null;

  const labels = anchor.querySelectorAll<HTMLElement>('[data-scope-label]');
  const text = labels.length
    ? Array.from(labels, (label) => label.innerText).join(', ')
    : anchor.innerText;

  return text ? (
    <Tooltip.Root
      open
      onOpenChange={(open) => {
        if (!open) setAnchor(undefined);
      }}
    >
      <Tooltip.Portal>
        <Tooltip.Positioner anchor={anchor} side="bottom" sideOffset={5}>
          <Tooltip.Popup>
            <Tooltip.Body>{text}</Tooltip.Body>
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  ) : null;
};

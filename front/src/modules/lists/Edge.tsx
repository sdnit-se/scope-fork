import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react';
import { useState } from 'react';
import { getLocaleTextDirection } from 'twenty-shared/translations';
import { themeCssVariables } from 'twenty-ui/theme';
import { useIsMobile } from 'twenty-ui/utilities';

import { getUiZoom } from '@/ui/theme/utils/getUiZoom';

const Handle = styled.div`
  bottom: 0;
  cursor: col-resize;
  inset-inline-end: -1px;
  position: absolute;
  top: 0;
  width: 10px;
  z-index: 1;

  &[data-held] {
    border-inline-end: 2px solid ${themeCssVariables.color.blue};
  }
`;

type EdgeProps = {
  width: number;
  least: number;
  most?: number;
  /** How wide it is while somebody holds the edge, and nothing when they have let go. */
  onHold: (width?: number) => void;
  onDone: (width: number) => void;
};

/** The edge of a column, which one drags to make it wider. */
export const Edge = ({ width, least, most = Infinity, onHold, onDone }: EdgeProps) => {
  const { i18n } = useLingui();
  const isMobile = useIsMobile();
  const [held, setHeld] = useState<{ x: number; zoom: number; width: number }>();
  // Where one reads from the right a column grows to the left.
  const way = getLocaleTextDirection(i18n.locale) === 'rtl' ? -1 : 1;
  const at = (x: number) => (held ? Math.min(most, Math.max(least, Math.round(held.width + (way * (x - held.x)) / held.zoom))) : width);

  if (isMobile) return null;
  return (
    <Handle
      role="separator"
      aria-orientation="vertical"
      data-held={held ? '' : undefined}
      // What it stands in may be dragged elsewhere, and this is not that.
      draggable
      onDragStart={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setHeld({ x: event.clientX, zoom: getUiZoom(), width });
      }}
      onPointerMove={({ clientX }) => held && onHold(at(clientX))}
      onPointerUp={({ clientX }) => held && at(clientX) !== held.width && onDone(at(clientX))}
      onLostPointerCapture={() => {
        setHeld(undefined);
        onHold();
      }}
    />
  );
};

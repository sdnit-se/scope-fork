import { useCallback, useEffect } from 'react';

import { useProcessScrollTop } from '@/object-record/record-table/virtualization/hooks/useProcessScrollTop';
import { useTriggerFetchPages } from '@/object-record/record-table/virtualization/hooks/useTriggerFetchPages';
import { useScrollWrapperHTMLElement } from '@/ui/utilities/scroll/hooks/useScrollWrapperHTMLElement';

export const RecordTableVirtualizedScrollEffect = () => {
  const { scrollWrapperHTMLElement } = useScrollWrapperHTMLElement();

  const { triggerFetchPages } = useTriggerFetchPages();

  const { processScrollTop } = useProcessScrollTop();

  const handleScrollEvent = useCallback(
    (scrollEvent: Event) => {
      if (!(scrollEvent.target instanceof Element)) {
        return;
      }

      processScrollTop(scrollEvent.target.scrollTop);
      triggerFetchPages();
    },
    [processScrollTop, triggerFetchPages],
  );

  useEffect(() => {
    scrollWrapperHTMLElement?.addEventListener('scroll', handleScrollEvent);

    return () => {
      scrollWrapperHTMLElement?.removeEventListener(
        'scroll',
        handleScrollEvent,
      );
    };
  }, [scrollWrapperHTMLElement, handleScrollEvent]);

  return <></>;
};

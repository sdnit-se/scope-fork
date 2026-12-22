import { atom, useAtomValue, useStore } from 'jotai';
import { useLayoutEffect } from 'react';

import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';

const unchanged = atom(() => true);

export const useSidePanelRecordTarget = () => {
  const store = useStore();
  const { closeSidePanelMenu } = useSidePanelMenu();
  const page = useAtomValue(sidePanelNavigationStackState.atom).at(-1);
  const target = page?.isRecordTargetCurrent ?? unchanged;
  const isCurrent = useAtomValue(target);

  useLayoutEffect(() => {
    if (!isCurrent) {
      closeSidePanelMenu();
    }
  }, [isCurrent, closeSidePanelMenu]);

  return {
    isRecordTargetCurrent: target,
    canConfirm: () => store.get(target),
    closeSidePanelMenu,
  };
};

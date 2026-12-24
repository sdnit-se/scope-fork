import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { useCallback } from 'react';
import {
  SidePanelPages,
  type RecordGqlOperationFilter,
} from 'twenty-shared/types';
import { IconUserPlus } from 'twenty-ui/icon';
import { v4 } from 'uuid';

import { useHeadlessCommandContextApi } from '@/command-menu-item/engine-command/hooks/useHeadlessCommandContextApi';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { addToMessageListPersonFilterComponentState } from '@/side-panel/pages/add-to-message-list/states/addToMessageListPersonFilterComponentState';

export const useOpenAddToMessageListInSidePanel = () => {
  const { isRecordTargetCurrent } = useHeadlessCommandContextApi();
  const store = useStore();
  const { navigateSidePanelMenu } = useSidePanelMenu();

  const openAddToMessageListInSidePanel = useCallback(
    (personFilter: RecordGqlOperationFilter) => {
      const pageId = v4();

      store.set(
        addToMessageListPersonFilterComponentState.atomFamily({
          instanceId: pageId,
        }),
        personFilter,
      );

      navigateSidePanelMenu({
        isRecordTargetCurrent,
        page: SidePanelPages.AddToMessageList,
        pageTitle: t`Add to List`,
        pageIcon: IconUserPlus,
        pageId,
      });
    },
    [isRecordTargetCurrent, navigateSidePanelMenu, store],
  );

  return { openAddToMessageListInSidePanel };
};

import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { useCallback } from 'react';
import { doNotTranslate } from 'twenty-shared/i18n';
import { AppPath } from 'twenty-shared/types';
import { getAppPath, isDefined } from 'twenty-shared/utils';
import { useIsMobile } from 'twenty-ui/utilities';

import { useOpenNewRecordTitleCell } from '@/object-record/record-title-cell/hooks/useOpenNewRecordTitleCell';
import { newRecordTitleCellToOpenState } from '@/object-record/record-title-cell/states/newRecordTitleCellToOpenState';
import { kindOf, kindsState } from '@/records/kinds';
import { tabsOf } from '@/records/page/pages';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';
import { activeTabIdComponentState } from '@/ui/layout/tab-list/states/activeTabIdComponentState';
import { word } from '~/areas/word';
import { useNavigateApp } from '~/hooks/useNavigateApp';

export const useOpenRecordInSidePanel = () => {
  const store = useStore();

  const { closeSidePanelMenu } = useSidePanelMenu();
  const { openRoutedPageInSidePanel } = useOpenRoutedPageInSidePanel();
  const { openNewRecordTitleCell } = useOpenNewRecordTitleCell();

  const isMobile = useIsMobile();
  const navigate = useNavigateApp();

  const openRecordInSidePanel = useCallback(
    ({
      recordId,
      objectNameSingular,
      tab,
      isNewRecord = false,
      resetNavigationStack = false,
    }: {
      recordId: string;
      objectNameSingular: string;
      tab?: string;
      isNewRecord?: boolean;
      resetNavigationStack?: boolean;
    }) => {
      const kind = kindOf(store.get(kindsState), objectNameSingular);
      const single = word(kind?.single ?? kind?.words ?? '');

      if (isMobile) {
        // Mobile escapes the panel router and cannot hand its hash to the main navigator, so seed the main tab
        if (isDefined(tab)) {
          store.set(
            activeTabIdComponentState.atomFamily({
              instanceId: tabsOf(objectNameSingular, recordId),
            }),
            tab,
          );
        }

        if (isNewRecord && kind) {
          store.set(newRecordTitleCellToOpenState.atom, {
            recordId,
            fieldName: kind.label,
          });
        }

        closeSidePanelMenu();

        // Main outlet on purpose: on mobile the panel is the viewport being escaped
        navigate(
          AppPath.RecordShowPage,
          {
            objectNameSingular,
            objectRecordId: recordId,
          },
          undefined,
          { surface: 'main' },
        );

        return null;
      }

      const navigationStack = store.get(sidePanelNavigationStackState.atom);

      const currentNavigationStackItem = navigationStack.at(-1);
      const currentRoutedLocation = currentNavigationStackItem?.routedLocation;
      const recordPath = getAppPath(AppPath.RecordShowPage, {
        objectNameSingular,
        objectRecordId: recordId,
      });
      const recordPathWithTab = isDefined(tab)
        ? `${recordPath}#${encodeURIComponent(tab)}`
        : recordPath;

      if (
        isDefined(currentNavigationStackItem) &&
        currentRoutedLocation?.pathname === recordPath
      ) {
        if (isDefined(tab) || resetNavigationStack) {
          openRoutedPageInSidePanel({
            path: recordPathWithTab,
            pageTitle: currentNavigationStackItem.pageTitle,
            replaceCurrent: true,
            resetNavigationStack,
          });
        }

        return currentNavigationStackItem.pageId;
      }

      if (!kind) {
        throw new Error(
          doNotTranslate(`There is no kind ${objectNameSingular}`),
        );
      }

      const pageComponentInstanceId = openRoutedPageInSidePanel({
        path: recordPathWithTab,
        pageTitle: isNewRecord ? t`New ${single}` : undefined,
        resetNavigationStack,
      });

      if (!isDefined(pageComponentInstanceId)) {
        return null;
      }

      if (isNewRecord) {
        openNewRecordTitleCell({ recordId, fieldName: kind.label });
      }

      // Callers seeding state for the record need the panel page's own context store instance
      return pageComponentInstanceId;
    },
    [
      closeSidePanelMenu,
      isMobile,
      navigate,
      openNewRecordTitleCell,
      openRoutedPageInSidePanel,
      store,
    ],
  );

  return {
    openRecordInSidePanel,
  };
};

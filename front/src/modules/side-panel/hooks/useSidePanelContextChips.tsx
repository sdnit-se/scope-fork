import { useAtomValue } from 'jotai';
import { useMemo } from 'react';
import { createPath } from 'react-router-dom';
import { SidePanelPages } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';

import { recordStoreRecordsSelector } from '@/object-record/record-store/states/selectors/recordStoreRecordsSelector';
import { kindOf, kindsState } from '@/records/kinds';
import { nameOf } from '@/records/values';
import { SidePanelContextChipIconWrapper } from '@/side-panel/components/SidePanelContextChipIconWrapper';
import { SidePanelContextRecordChipAvatars } from '@/side-panel/components/SidePanelContextRecordChipAvatars';
import { useSidePanelHistory } from '@/side-panel/hooks/useSidePanelHistory';
import { getRecordShowParamsFromPath } from '@/side-panel/routing/utils/getRecordShowParamsFromPath';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';
import { useAtomFamilySelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilySelectorValue';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

export const useSidePanelContextChips = () => {
  const theme = useTheme();
  const iconSizeSm = theme.icon.size.sm;
  const sidePanelNavigationStack = useAtomStateValue(
    sidePanelNavigationStackState,
  );

  const kinds = useAtomValue(kindsState);

  const { navigateSidePanelHistory } = useSidePanelHistory();

  const routedRecordIds = sidePanelNavigationStack.flatMap((page) => {
    if (page.page !== SidePanelPages.RoutedPage) {
      return [];
    }

    const recordShowParams = getRecordShowParamsFromPath(
      createPath(page.routedLocation),
    );

    return isDefined(recordShowParams) ? [recordShowParams.objectRecordId] : [];
  });

  const allRecordIds = Array.from(new Set(routedRecordIds));

  const records = useAtomFamilySelectorValue(recordStoreRecordsSelector, {
    recordIds: allRecordIds,
  });

  const contextChips = useMemo(() => {
    const visibleSidePanelNavigationStack = sidePanelNavigationStack
      .map((page, originalStackIndex) => ({ page, originalStackIndex }))
      .filter(({ page }) => page.page !== SidePanelPages.CommandMenuDisplay);

    return visibleSidePanelNavigationStack
      .map(({ page, originalStackIndex }, visibleIndex) => {
        const isLastChip =
          visibleIndex === visibleSidePanelNavigationStack.length - 1;

        const routedRecordShowParams =
          page.page === SidePanelPages.RoutedPage
            ? getRecordShowParamsFromPath(createPath(page.routedLocation))
            : null;

        const recordId = routedRecordShowParams?.objectRecordId;

        const kind = kindOf(kinds, routedRecordShowParams?.objectNameSingular);

        if (isDefined(recordId) && !isLastChip) {
          const record = records.find((record) => record.id === recordId);

          if (!kind || !record) {
            return null;
          }

          return {
            page,
            Icons: [
              <SidePanelContextRecordChipAvatars kind={kind} record={record} />,
            ],
            text: nameOf(kind, record),
            onClick: () => {
              navigateSidePanelHistory(originalStackIndex);
            },
          };
        }

        return {
          page,
          Icons: isLastChip
            ? [<page.pageIcon size={iconSizeSm} />]
            : [
                <SidePanelContextChipIconWrapper>
                  <page.pageIcon
                    size={iconSizeSm}
                    color={
                      isDefined(page.pageIconColor) &&
                      page.pageIconColor !== 'currentColor'
                        ? page.pageIconColor
                        : themeCssVariables.font.color.tertiary
                    }
                  />
                </SidePanelContextChipIconWrapper>,
              ],
          text: page.pageTitle,
          onClick: isLastChip
            ? undefined
            : () => {
                navigateSidePanelHistory(originalStackIndex);
              },
        };
      })
      .filter(isDefined);
  }, [
    sidePanelNavigationStack,
    navigateSidePanelHistory,
    iconSizeSm,
    kinds,
    records,
  ]);

  return {
    contextChips,
  };
};

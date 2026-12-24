import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';

/** What a button does that opens a page of its area beside the one record that is picked or open, such as `/ponds` for `/ponds/:id`. */
export const useBeside = (address: string) => {
  const { openRoutedPageInSidePanel } = useOpenRoutedPageInSidePanel();

  return ({ selectedRecords }: HeadlessCommandContextApi) =>
    openRoutedPageInSidePanel({
      path: `${address}/${selectedRecords[0].id}`,
      resetNavigationStack: true,
    });
};

import { isDefined } from 'twenty-shared/utils';

import { HeaderIdentifier } from '@/ui/layout/page/components/HeaderIdentifier';
import { SidePanelPages } from 'twenty-shared/types';
import { useTheme } from 'twenty-ui/theme';

import { type SidePanelContextChipProps } from '@/side-panel/types/SidePanelContextChipProps';

type SidePanelPageInfoProps = {
  pageChip: SidePanelContextChipProps | undefined;
};

export const SidePanelPageInfo = ({ pageChip }: SidePanelPageInfoProps) => {
  const theme = useTheme();

  if (!isDefined(pageChip)) {
    return null;
  }

  const shouldShowPageIcon = pageChip.page?.page
    ? [
        SidePanelPages.EmailBlockSettings,
        SidePanelPages.EmailPageStyle,
        SidePanelPages.EmailBlockStyle,
        SidePanelPages.AddToMessageList,
        SidePanelPages.MergeRecords,
        SidePanelPages.MergeWithRecord,
        SidePanelPages.RecordCreationFormSettings,
        SidePanelPages.UpdateRecords,
      ].includes(pageChip.page.page)
    : false;

  if (shouldShowPageIcon && isDefined(pageChip.page)) {
    const PageIcon = pageChip.page.pageIcon;

    return (
      <HeaderIdentifier
        icon={
          <PageIcon size={theme.icon.size.md} stroke={theme.icon.stroke.sm} />
        }
        iconColor={theme.font.color.tertiary}
        title={pageChip.text ?? ''}
      />
    );
  }

  return <HeaderIdentifier title={pageChip.text ?? ''} />;
};

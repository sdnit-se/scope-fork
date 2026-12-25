import { MultiItemFieldSearchHeader } from '@/object-record/record-field/ui/meta-types/input/components/MultiItemFieldSearchHeader';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { OverlayMenuList } from '@/ui/layout/overlay/components/OverlayMenuList';
import { OverlayMenuListSeparator } from '@/ui/layout/overlay/components/OverlayMenuListSeparator';
import { type ReactNode } from 'react';
import { isDefined } from 'twenty-shared/utils';

type MultiItemFieldListProps = {
  children?: ReactNode;
  hasItems: boolean;
  footerInput?: ReactNode;
  addButton?: ReactNode;
  shouldShowSearch: boolean;
  searchFilter: string;
  onSearchFilterChange: (searchFilter: string) => void;
};

export const MultiItemFieldList = ({
  children,
  hasItems,
  footerInput,
  addButton,
  shouldShowSearch,
  searchFilter,
  onSearchFilterChange,
}: MultiItemFieldListProps) => {
  const hasFooterContent = isDefined(footerInput) || isDefined(addButton);

  return (
    <OverlayMenuList
      width={GenericDropdownContentWidth.Large}
      header={
        shouldShowSearch ? (
          <MultiItemFieldSearchHeader
            value={searchFilter}
            onChange={onSearchFilterChange}
          />
        ) : undefined
      }
      footer={
        <>
          {hasItems && hasFooterContent && <OverlayMenuListSeparator />}
          {footerInput}
          {addButton}
        </>
      }
    >
      {children}
    </OverlayMenuList>
  );
};

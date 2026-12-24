import { ObjectMetadataIcon } from '@/object-metadata/components/ObjectMetadataIcon';
import { useReadableObjectMetadataItems } from '@/object-metadata/hooks/useReadableObjectMetadataItems';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { TintedIconTile } from 'twenty-ui/components/data-display';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconCube } from 'twenty-ui/icon';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

const StyledHeader = styled.div`
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  color: ${themeCssVariables.font.color.primary};
  font-size: ${themeCssVariables.font.size.md};
  font-weight: ${themeCssVariables.font.weight.medium};
  padding: ${themeCssVariables.spacing[2]};
`;

type SidePanelObjectFilterDropdownContentProps = {
  selectedObjectNameSingular: string | null;
  onSelectObject: (objectNameSingular: string | null) => void;
};

export const SidePanelObjectFilterDropdownContent = ({
  selectedObjectNameSingular,
  onSelectObject,
}: SidePanelObjectFilterDropdownContentProps) => {
  const { t } = useLingui();
  const theme = useTheme();
  const [filterSearch, setFilterSearch] = useState('');
  const { readableObjectMetadataItems } = useReadableObjectMetadataItems();

  const searchFilter = filterSearch.toLowerCase();

  // Those that hold Scope itself together are not searched.
  const displayedObjects = readableObjectMetadataItems.filter(
    ({ isSystem, labelPlural }) =>
      !isSystem && labelPlural.toLowerCase().includes(searchFilter),
  );

  const allObjectsLabel = t`All objects`;

  const isAllObjectsOptionMatchingSearch = allObjectsLabel
    .toLowerCase()
    .includes(searchFilter);

  return (
    <>
      <StyledHeader>{t`Object`}</StyledHeader>
      <Dropdown.Search
        value={filterSearch}
        placeholder={t`Search`}
        aria-label={t`Search`}
        onValueChange={setFilterSearch}
      />
      <Dropdown.Separator />
      <Dropdown.Section scrollable>
        {isAllObjectsOptionMatchingSearch && (
          <Dropdown.OptionItem
            onSelect={() => onSelectObject(null)}
            selected={selectedObjectNameSingular === null}
            startIcon={
              <TintedIconTile icon={<IconCube size={theme.icon.size.md} />} />
            }
          >
            {allObjectsLabel}
          </Dropdown.OptionItem>
        )}
        {displayedObjects.map((objectMetadataItem) => (
          <Dropdown.OptionItem
            key={objectMetadataItem.id}
            onSelect={() => onSelectObject(objectMetadataItem.nameSingular)}
            selected={
              selectedObjectNameSingular === objectMetadataItem.nameSingular
            }
            startIcon={
              <ObjectMetadataIcon objectMetadataItem={objectMetadataItem} />
            }
          >
            {objectMetadataItem.labelPlural}
          </Dropdown.OptionItem>
        ))}
      </Dropdown.Section>
    </>
  );
};

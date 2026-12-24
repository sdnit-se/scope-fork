import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { useState } from 'react';
import { TintedIconTile } from 'twenty-ui/components/data-display';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconCube } from 'twenty-ui/icon';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

import { KindIcon } from '@/records/KindIcon';
import { isInner, kindsState } from '@/records/kinds';
import { word } from '~/areas/word';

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
  const kinds = useAtomValue(kindsState);

  const searchFilter = filterSearch.toLowerCase();

  // Those that hold Scope itself together are not searched.
  const displayedObjects = kinds.filter(
    ({ name, words }) =>
      !isInner(name) && word(words).toLowerCase().includes(searchFilter),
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
        {displayedObjects.map((kind) => (
          <Dropdown.OptionItem
            key={kind.name}
            onSelect={() => onSelectObject(kind.name)}
            selected={selectedObjectNameSingular === kind.name}
            startIcon={<KindIcon kind={kind} />}
          >
            {word(kind.words)}
          </Dropdown.OptionItem>
        ))}
      </Dropdown.Section>
    </>
  );
};

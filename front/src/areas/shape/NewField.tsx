import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components/layout';
import { IconSearch } from 'twenty-ui/icon';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';
import { normalizeSearchText } from 'twenty-ui/utilities';

import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsCard } from '@/settings/components/SettingsCard';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { word } from '~/areas/word';

import { kindAt, useShape } from './shape';
import { SORTS } from './types';

const StyledCards = styled.div`
  display: grid;
  gap: ${themeCssVariables.spacing[2]};
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
`;

const DESCRIPTIONS = {
  Basic: 'All the basic field types you need to start',
  Contacts: 'How somebody is reached',
  Advanced: 'Links to other records, files and data of programs',
} as const;

/** What a new field is to hold. That never changes afterwards. */
const NewField = () => {
  const { t } = useLingui();
  const theme = useTheme();
  const { kinds: address = '' } = useParams();
  const kind = kindAt(useShape(), address);
  const [search, setSearch] = useState('');

  return (
    <SettingsPageLayout
      title={t`1. Select a field type`}
      links={[
        { children: t`Workspace`, href: getSettingsPath(SettingsPath.General) },
        { children: t`Objects`, href: getSettingsPath(SettingsPath.Objects) },
        {
          children: word(kind?.words ?? ''),
          href: getSettingsPath(SettingsPath.ObjectDetail, {
            objectNamePlural: address,
          }),
        },
        { children: t`New Field` },
      ]}
    >
      <SettingsPageContainer>
        <SettingsTextInput
          instanceId="new-field-type-search"
          LeftIcon={IconSearch}
          placeholder={t`Search a type`}
          value={search}
          onChange={setSearch}
          fullWidth
        />
        {(['Basic', 'Contacts', 'Advanced'] as const).map((group) => (
          <Section.Root key={group}>
            <Section.Header
              title={word(group)}
              description={word(DESCRIPTIONS[group])}
            />
            <StyledCards>
              {SORTS.filter(
                (one) =>
                  one.group === group &&
                  normalizeSearchText(word(one.words)).includes(
                    normalizeSearchText(search),
                  ),
              ).map(({ is, words, Icon }) => (
                <SettingsCard
                  key={is}
                  to={getSettingsPath(
                    SettingsPath.ObjectNewFieldConfigure,
                    { objectNamePlural: address },
                    { type: is },
                  )}
                  Icon={
                    <Icon
                      size={theme.icon.size.xl}
                      stroke={theme.icon.stroke.sm}
                    />
                  }
                  title={word(words)}
                />
              ))}
            </StyledCards>
          </Section.Root>
        ))}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};

export default NewField;

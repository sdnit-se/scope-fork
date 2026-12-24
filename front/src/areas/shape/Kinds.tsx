import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { scope, sentence } from 'scope';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { SearchInput } from 'twenty-ui/components/input';
import { Section } from 'twenty-ui/components/layout';
import { Dropdown } from 'twenty-ui/components/navigation';
import { SettingsRow } from 'twenty-ui/components/settings';
import {
  IconArchive,
  IconChevronRight,
  IconEye,
  IconPlus,
  IconSettings,
  useIcons,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';
import { normalizeSearchText } from 'twenty-ui/utilities';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { INNER, many } from '@/records/kinds';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsNameCellSecondaryLabel } from '@/settings/components/SettingsNameCellSecondaryLabel';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsSearchFilterTrigger } from '@/settings/components/SettingsSearchFilterTrigger';
import { NavigationButton } from '@/ui/input/components/NavigationButton';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { Table } from '@/ui/layout/table/components/Table';
import { TableBody } from '@/ui/layout/table/components/TableBody';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableHeader } from '@/ui/layout/table/components/TableHeader';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { word } from '~/areas/word';
import { isOwn, useCounts, useShape } from './shape';

const COLUMNS = 'minmax(180px, 1fr) 140px 80px 100px 36px';

const StyledSearch = styled.div`
  padding-bottom: ${themeCssVariables.spacing[2]};
`;

const StyledScroll = styled.div`
  overflow-x: auto;

  > div {
    min-width: 520px;
  }
`;

/** Every kind of record, with how many there are. */
const Kinds = () => {
  const { t } = useLingui();
  const theme = useTheme();
  const { getIcon } = useIcons();
  const { formatNumber } = useNumberFormat();
  const { enqueueToast } = useToast();
  const shape = useShape();
  const [search, setSearch] = useState('');
  const [withOff, setWithOff] = useState(true);
  const [withInner, setWithInner] = useState(false);

  const kinds = (shape?.kinds ?? [])
    .map((kind) => ({
      ...kind,
      name: kind.name ?? '',
      shown: word(kind.words ?? ''),
    }))
    .filter(
      ({ name, shown, off }) =>
        (withOff || !off) &&
        (withInner || !INNER.has(name)) &&
        normalizeSearchText(shown).includes(normalizeSearchText(search)),
    )
    .sort((a, b) => a.shown.localeCompare(b.shown));
  const counts = useCounts(
    kinds.filter(({ off }) => !off).map(({ name }) => name),
  );

  return (
    <SettingsPageLayout
      title={t`Data model`}
      links={[
        { children: t`Workspace`, href: getSettingsPath(SettingsPath.General) },
        { children: t`Objects` },
      ]}
      actionButton={
        <NavigationButton
          startIcon={<IconPlus />}
          size="sm"
          variant="solid"
          color="accent"
          to={getSettingsPath(SettingsPath.NewObject)}
        >{t`Add object`}</NavigationButton>
      }
    >
      <SettingsPageContainer>
        <Section.Root>
          <Section.Header
            title={t`Objects`}
            description={t`Manage objects, fields and relationships`}
          />
          <StyledSearch>
            <SearchInput
              placeholder={t`Search for an object...`}
              value={search}
              onValueChange={setSearch}
              actions={
                <DropdownRoot dropdownId="kinds-filter" type="panel">
                  <SettingsSearchFilterTrigger />
                  <DropdownContent side="bottom" align="end" sideOffset={8}>
                    <Dropdown.Section>
                      <SettingsRow
                        startElement={<IconArchive />}
                        onCheckedChange={() => setWithOff(!withOff)}
                        checked={withOff}
                      >{t`Deactivated`}</SettingsRow>
                      <SettingsRow
                        startElement={<IconSettings />}
                        onCheckedChange={() => setWithInner(!withInner)}
                        checked={withInner}
                      >{t`System objects`}</SettingsRow>
                    </Dropdown.Section>
                  </DropdownContent>
                </DropdownRoot>
              }
            />
          </StyledSearch>
          <StyledScroll>
            <Table>
              <TableRow gridTemplateColumns={COLUMNS}>
                <TableHeader>{t`Name`}</TableHeader>
                <TableHeader>{t`Type`}</TableHeader>
                <TableHeader align="right">{t`Fields`}</TableHeader>
                <TableHeader align="right">{t`Instances`}</TableHeader>
                <TableHeader />
              </TableRow>
              <TableBody>
                {kinds.map((kind) => {
                  const Icon = getIcon(kind.icon);
                  return (
                    <TableRow
                      key={kind.id}
                      gridTemplateColumns={COLUMNS}
                      to={
                        kind.off
                          ? undefined
                          : getSettingsPath(SettingsPath.ObjectDetail, {
                              objectNamePlural: many(kind.name),
                            })
                      }
                    >
                      <TableCell
                        color={themeCssVariables.font.color.primary}
                        gap={themeCssVariables.spacing[2]}
                      >
                        <Icon
                          size={theme.icon.size.md}
                          stroke={theme.icon.stroke.sm}
                        />
                        {kind.shown}
                        {kind.off && (
                          <SettingsNameCellSecondaryLabel>{t`Deactivated`}</SettingsNameCellSecondaryLabel>
                        )}
                      </TableCell>
                      <TableCell>
                        {isOwn(kind.name) ? t`Custom` : t`Standard`}
                      </TableCell>
                      <TableCell align="right">
                        {formatNumber(
                          shape?.fields.filter(
                            (field) => field.kind === kind.name,
                          ).length ?? 0,
                        )}
                      </TableCell>
                      <TableCell align="right">
                        {counts && !kind.off
                          ? formatNumber(counts[kind.name] ?? 0)
                          : ''}
                      </TableCell>
                      <TableCell align="center">
                        {kind.off ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              scope
                                .change([
                                  { kind: 'kind', id: kind.id, trash: false },
                                ])
                                .catch((e) =>
                                  enqueueToast({
                                    status: 'error',
                                    children: word(sentence(e)),
                                  }),
                                )
                            }
                          >{t`Activate`}</Button>
                        ) : (
                          <IconChevronRight
                            size={theme.icon.size.md}
                            stroke={theme.icon.stroke.sm}
                            color={theme.font.color.tertiary}
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </StyledScroll>
        </Section.Root>
        <Section.Root>
          <Section.Header
            title={t`Visualize data model`}
            description={t`See your data structure as an interactive diagram`}
          />
          <NavigationButton
            to={getSettingsPath(SettingsPath.ObjectOverview)}
            size="md"
            startIcon={<IconEye />}
            variant="outline"
          >{t`Visualize`}</NavigationButton>
        </Section.Root>
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};

export default Kinds;

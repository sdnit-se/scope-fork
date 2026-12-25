import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { type Field, type Kind, type Linked } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { useIcons } from 'twenty-ui/icon';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';
import { useIsMobile } from 'twenty-ui/utilities';

import { Face } from '@/file/components/Face';
import { type WayBack } from '@/lists/Table';
import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { RecordTitleCellContainerType } from '@/object-record/record-title-cell/types/RecordTitleCellContainerType';
import { fieldOf, many } from '@/records/kinds';
import { useNeighbours } from '@/records/neighbours';
import { Title } from '@/records/page/Title';
import { wordOf } from '@/records/Shown';
import { nameOf, type Row, shapeOf } from '@/records/values';
import { word } from '~/areas/word';
import { useNavigateApp } from '~/hooks/useNavigateApp';

const StyledLine = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  overflow: hidden;
  width: 100%;
`;

const StyledKind = styled.button`
  align-items: center;
  background: none;
  border: none;
  color: ${themeCssVariables.font.color.tertiary};
  cursor: pointer;
  display: flex;
  flex-shrink: 0;
  font: inherit;
  gap: ${themeCssVariables.spacing[1]};
  padding: 0;
`;

const StyledPlace = styled.span`
  color: ${themeCssVariables.font.color.tertiary};
  flex-shrink: 0;
  white-space: nowrap;
`;

/** What a record's value in the field that a list is grouped by is called. */
const saidOf = (field: Field, row: Row) => {
  const value = row[field.name] as Linked | string | null | undefined;
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'object') return value.name;
  const choice = field.choices?.find(({ is }) => is === value);

  return choice ? wordOf(choice) : String(value);
};

/** Which list one came from, whose page it is, and where it stands in the list. */
export const Breadcrumb = ({ kind, row }: { kind: Kind; row: Row }) => {
  const theme = useTheme();
  const { getIcon } = useIcons();
  const { formatNumber } = useNumberFormat();
  const isMobile = useIsMobile();
  const goTo = useNavigateApp();
  const { at, count, name, by } = useNeighbours(kind, row);
  const field = by === undefined ? undefined : fieldOf(kind, by);
  const group = field && saidOf(field, row);
  const [rank, total] = [formatNumber(at ?? 0), formatNumber(count)];
  const viewName = word(name ?? '');
  const Icon = getIcon(kind.icon);

  return (
    <StyledLine data-testid="top-bar-title">
      {isMobile ? (
        <Face
          name={nameOf(kind, row)}
          colorSeed={row.id}
          size="md"
          shape={shapeOf(kind.name)}
        />
      ) : (
        <StyledKind
          type="button"
          onClick={() =>
            goTo(
              AppPath.RecordIndexPage,
              { objectNamePlural: many(kind.name) },
              undefined,
              {
                // One that has been thrown away is counted among those in the trash.
                state: {
                  back: { kind: kind.name, at: row.trashed_at ? null : at },
                } satisfies WayBack,
              },
            )
          }
        >
          <Icon size={theme.icon.size.md} stroke={theme.icon.stroke.sm} />
          {word(kind.words)}
          <span>/</span>
        </StyledKind>
      )}
      <Title
        kind={kind}
        row={row}
        size={isMobile ? 'sm' : 'xs'}
        place={RecordTitleCellContainerType.PageHeader}
      />
      {!isMobile && !!at && (
        <StyledPlace>
          {name === null || name === undefined
            ? `(${rank}/${total})`
            : group
              ? t`(${rank}/${total} in ${viewName} → ${group})`
              : t`(${rank}/${total} in ${viewName})`}
        </StyledPlace>
      )}
    </StyledLine>
  );
};

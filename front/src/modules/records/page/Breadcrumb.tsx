import { styled } from '@linaria/react';
import { type Kind } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { useIcons } from 'twenty-ui/icon';
import { Avatar } from 'twenty-ui/primitives/data-display';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';
import { useIsMobile } from 'twenty-ui/utilities';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { useObjectMetadataItem } from '@/object-metadata/hooks/useObjectMetadataItem';
import { RecordTitleCellContainerType } from '@/object-record/record-title-cell/types/RecordTitleCellContainerType';
import { useNeighbours } from '@/records/neighbours';
import { Title } from '@/records/page/Title';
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

/** Which list one came from, whose page it is, and where it stands in the list. */
export const Breadcrumb = ({ kind, row }: { kind: Kind; row: Row }) => {
  const theme = useTheme();
  const { getIcon } = useIcons();
  const { formatNumber } = useNumberFormat();
  const isMobile = useIsMobile();
  const goTo = useNavigateApp();
  const { objectMetadataItem } = useObjectMetadataItem({
    objectNameSingular: kind.name,
  });
  const { at, count } = useNeighbours(
    kind.name,
    row.id,
    Boolean(row.trashed_at),
  );
  const Icon = getIcon(kind.icon);

  return (
    <StyledLine data-testid="top-bar-title">
      {isMobile ? (
        <Avatar
          name={nameOf(kind, row)}
          colorSeed={row.id}
          size="md"
          shape={shapeOf(kind.name)}
        />
      ) : (
        <StyledKind
          type="button"
          onClick={() =>
            goTo(AppPath.RecordIndexPage, {
              objectNamePlural: objectMetadataItem.namePlural,
            })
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
      {!isMobile && at > 0 && (
        <StyledPlace>
          ({formatNumber(at)}/{formatNumber(count)})
        </StyledPlace>
      )}
    </StyledLine>
  );
};

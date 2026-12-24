import { styled } from '@linaria/react';
import { Trans } from '@lingui/react/macro';
import { type Kind } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';

import { dateLocaleState } from '@/localization/states/dateLocaleState';
import { RecordTitleCellContainerType } from '@/object-record/record-title-cell/types/RecordTitleCellContainerType';
import { Picture } from '@/records/page/Picture';
import { Title } from '@/records/page/Title';
import { mayEdit, type Row } from '@/records/values';
import { fieldOf } from '@/records/kinds';
import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';
import { UndecoratedLink } from '@/ui/navigation/link/components/UndecoratedLink/UndecoratedLink';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useNavigateApp } from '~/hooks/useNavigateApp';
import {
  beautifyExactDateTime,
  beautifyPastDateRelativeToNow,
} from '~/utils/date-utils';

const StyledWho = styled.div<{ isBeside: boolean }>`
  align-items: center;
  display: flex;
  font-size: ${({ isBeside }) =>
    isBeside ? themeCssVariables.font.size.md : themeCssVariables.font.size.lg};
  font-weight: ${themeCssVariables.font.weight.semiBold};
  gap: ${themeCssVariables.spacing[1]};
  min-width: 0;
`;

const StyledName = styled.h3`
  font: inherit;
  margin: 0;
  min-width: 0;
`;

const StyledMade = styled.div`
  color: ${themeCssVariables.font.color.tertiary};
  font-size: ${themeCssVariables.font.size.sm};
  white-space: nowrap;
`;

/** The name and the picture of a record. In the panel a name that cannot be changed leads to the record's own page. */
export const Who = ({
  kind,
  row,
  isBeside = false,
}: {
  kind: Kind;
  row: Row;
  isBeside?: boolean;
}) => {
  const goTo = useNavigateApp();
  const address = {
    objectNameSingular: kind.name,
    objectRecordId: row.id,
  };
  const title = (
    <StyledName>
      <Title
        kind={kind}
        row={row}
        size="sm"
        place={
          isBeside
            ? RecordTitleCellContainerType.PageHeader
            : RecordTitleCellContainerType.ShowPage
        }
      />
    </StyledName>
  );

  return (
    <StyledWho isBeside={isBeside}>
      <Picture kind={kind} row={row} />
      {isBeside && !mayEdit(kind, fieldOf(kind, kind.label), row) ? (
        <UndecoratedLink
          to={getAppPath(AppPath.RecordShowPage, address)}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            goTo(AppPath.RecordShowPage, address, undefined, {
              surface: 'main',
            });
          }}
        >
          {title}
        </UndecoratedLink>
      ) : (
        title
      )}
    </StyledWho>
  );
};

export const MadeAt = ({ row }: { row: Row }) => {
  const { localeCatalog } = useAtomStateValue(dateLocaleState);
  if (typeof row.made_at !== 'string') return null;
  const beautifiedCreatedAt = beautifyPastDateRelativeToNow(
    row.made_at,
    localeCatalog,
  );

  return (
    <Tooltip
      delay={TooltipDelay.mediumDelay}
      content={beautifyExactDateTime(row.made_at)}
      side="left"
    >
      <StyledMade>
        <Trans>Created {beautifiedCreatedAt}</Trans>
      </StyledMade>
    </Tooltip>
  );
};

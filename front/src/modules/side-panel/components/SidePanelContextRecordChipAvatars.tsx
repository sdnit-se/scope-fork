import { styled } from '@linaria/react';
import { type Kind } from 'scope';
import { themeCssVariables } from 'twenty-ui/theme';

import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { RecordFace } from '@/records/KindIcon';
import { nameOf, shapeOf } from '@/records/values';

const StyledIconWrapper = styled.div<{
  withIconBackground?: boolean;
  borderColor: string;
}>`
  align-items: center;
  background: ${({ withIconBackground }) =>
    withIconBackground ? themeCssVariables.background.primary : 'unset'};
  border: 1px solid
    ${({ withIconBackground, borderColor }) =>
      withIconBackground ? borderColor : 'transparent'};
  &:not(:first-of-type) {
    margin-left: -${themeCssVariables.spacing[1]};
  }
  border-radius: ${themeCssVariables.border.radius.sm};
  display: flex;
  justify-content: center;
`;

export const SidePanelContextRecordChipAvatars = ({
  kind,
  record,
  borderColor = themeCssVariables.border.color.medium,
}: {
  kind: Kind;
  record: ObjectRecord;
  borderColor?: string;
}) => {
  return (
    <StyledIconWrapper
      withIconBackground={shapeOf(kind.name) !== 'circle'}
      borderColor={borderColor}
    >
      <RecordFace
        kind={kind}
        id={record.id}
        name={nameOf(kind, record)}
        size="sm"
      />
    </StyledIconWrapper>
  );
};

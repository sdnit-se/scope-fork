import { useFieldIcon } from '@/lists/Fields';
import { type Hit } from 'scope';
import { useDebounce } from 'use-debounce';
import { fieldOf, useKind } from '@/records/kinds';
import { useRow } from '@/records/seen';
import { Shown } from '@/records/Shown';
import { shapeOf } from '@/records/values';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { viewsSelector } from '@/views/states/selectors/viewsSelector';
import { isDefined } from 'twenty-shared/utils';
import { word } from '~/areas/word';
import { SkeletonLine } from '@/ui/feedback/skeleton/components/SkeletonLine';
import { recordStoreIdentifierFamilySelector } from '@/object-record/record-store/states/selectors/recordStoreIdentifierFamilySelector';
import { FieldWidgetShowMoreButton } from '@/page-layout/widgets/field/components/FieldWidgetShowMoreButton';
import { HeaderIdentifier } from '@/ui/layout/page/components/HeaderIdentifier';
import { SIDE_PANEL_SEARCH_RECORD_PREVIEW_MAX_COLLAPSED_FIELDS } from '@/side-panel/pages/search/constants/SidePanelSearchRecordPreviewMaxCollapsedFields';
import { SIDE_PANEL_SEARCH_RECORD_PREVIEW_WIDTH } from '@/side-panel/pages/search/constants/SidePanelSearchRecordPreviewWidth';
import { styled } from '@linaria/react';
import { useState } from 'react';
import { SKELETON_HEIGHT_SIZES } from 'twenty-ui/primitives/feedback';
import { themeCssVariables } from 'twenty-ui/theme';

const SKELETON_HEIGHT = SKELETON_HEIGHT_SIZES.s;

// Pinned width so the card keeps its shape across records of different objects
const StyledCard = styled.div`
  background: ${themeCssVariables.background.primary};
  border-radius: ${themeCssVariables.border.radius.md};
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  width: ${SIDE_PANEL_SEARCH_RECORD_PREVIEW_WIDTH}px;
`;

const StyledHeader = styled.div`
  align-items: center;
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  display: flex;
  height: 40px;
  padding: 0 ${themeCssVariables.spacing[2]};
`;

const StyledTitleText = styled.div`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const StyledFieldList = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  max-height: calc(50dvh / var(--t-zoom, 1));
  overflow-y: auto;
  padding: ${themeCssVariables.spacing[3]};
`;

// Rows keep a fixed height so the card does not resize as values arrive
const StyledFieldRow = styled.div`
  align-items: center;
  box-sizing: border-box;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  height: 24px;
`;

const StyledFieldLabel = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.tertiary};
  display: flex;
  flex-shrink: 0;
  font-size: ${themeCssVariables.font.size.md};
  gap: ${themeCssVariables.spacing[2]};
  width: 104px;
`;

const StyledFieldLabelText = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const StyledFieldIcon = styled.span`
  align-items: center;
  display: flex;
  flex-shrink: 0;
  height: 16px;
  width: 16px;
`;

const StyledShowMoreContainer = styled.div`
  display: flex;
`;

const StyledFieldValue = styled.div`
  color: ${themeCssVariables.font.color.primary};
  font-size: ${themeCssVariables.font.size.md};
  min-width: 0;
  overflow: hidden;
`;

/** What the list of its kind shows of a record, beside the line that the keyboard stands on. */
export const SidePanelSearchRecordPreviewCard = ({ hit }: { hit: Hit }) => {
  const kind = useKind(hit.kind);
  const iconOf = useFieldIcon();
  const [areAllShown, setAreAllShown] = useState(false);
  const columns = useAtomStateValue(viewsSelector)
    .find(({ objectMetadataId }) => objectMetadataId === hit.kind)
    ?.viewFields.toSorted((a, b) => a.position - b.position)
    .map(({ fieldMetadataId }) => fieldMetadataId.slice(hit.kind.length + 1));
  const fields = (columns ?? [])
    .filter((name) => name !== kind?.label)
    .map((name) => fieldOf(kind, name))
    .filter(isDefined);
  // Whoever walks past a line with the arrows has nothing asked for it.
  const [id] = useDebounce(hit.id, 200);
  const { row } = useRow(
    hit.kind,
    id,
    fields.map(({ name }) => name),
  );
  const shown = areAllShown
    ? fields
    : fields.slice(0, SIDE_PANEL_SEARCH_RECORD_PREVIEW_MAX_COLLAPSED_FIELDS);

  return (
    <StyledCard>
      <StyledHeader>
        <HeaderIdentifier
          avatar={{
            name: hit.name,
            colorSeed: hit.id,
            shape: shapeOf(hit.kind),
          }}
          title={<StyledTitleText>{hit.name}</StyledTitleText>}
        />
      </StyledHeader>

      <StyledFieldList>
        {shown.map((field) => {
          const FieldIcon = iconOf(field);

          return (
            <StyledFieldRow key={field.name}>
              <StyledFieldLabel>
                <StyledFieldIcon>
                  <FieldIcon size={16} />
                </StyledFieldIcon>
                <StyledFieldLabelText>{word(field.words)}</StyledFieldLabelText>
              </StyledFieldLabel>
              <StyledFieldValue>
                {row?.id === hit.id ? (
                  <Shown field={field} row={row} still />
                ) : (
                  <SkeletonLine width={120} height={SKELETON_HEIGHT} />
                )}
              </StyledFieldValue>
            </StyledFieldRow>
          );
        })}
        {fields.length > shown.length && (
          // Keeping focus on the search input so arrow keys still move through results
          <StyledShowMoreContainer
            onMouseDown={(event) => event.preventDefault()}
          >
            <FieldWidgetShowMoreButton
              remainingCount={fields.length - shown.length}
              onClick={() => setAreAllShown(true)}
            />
          </StyledShowMoreContainer>
        )}
      </StyledFieldList>
    </StyledCard>
  );
};

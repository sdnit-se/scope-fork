import { SkeletonLine } from '@/ui/feedback/skeleton/components/SkeletonLine';
import { viewableRichTextComponentState } from '@/side-panel/pages/rich-text-page/states/viewableRichTextComponentState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { styled } from '@linaria/react';
import { lazy, Suspense } from 'react';
import { SKELETON_HEIGHT_SIZES } from 'twenty-ui/primitives/feedback';
import { themeCssVariables } from 'twenty-ui/theme';

const ActivityRichTextEditor = lazy(() =>
  import('@/activities/components/ActivityRichTextEditor').then((module) => ({
    default: module.ActivityRichTextEditor,
  })),
);

const StyledContainer = styled.div`
  box-sizing: border-box;
  margin: ${themeCssVariables.spacing[4]} -8px;
  padding-inline: 44px 0px;
  width: 100%;
`;

const LoadingSkeleton = () => {
  return (
    <SkeletonLine
      borderRadius={themeCssVariables.border.radius.smRound}
      height={SKELETON_HEIGHT_SIZES.s}
    />
  );
};

export const SidePanelEditRichTextPage = () => {
  const { recordId, objectNameSingular } = useAtomStateValue(
    viewableRichTextComponentState,
  );

  return (
    <StyledContainer>
      <Suspense fallback={<LoadingSkeleton />}>
        <ActivityRichTextEditor
          activityId={recordId}
          activityObjectNameSingular={
            objectNameSingular === 'task' ? 'task' : 'note'
          }
        />
      </Suspense>
    </StyledContainer>
  );
};

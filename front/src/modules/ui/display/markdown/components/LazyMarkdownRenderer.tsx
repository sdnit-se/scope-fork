import {
  StyledMarkdownContainer,
  StyledSkeletonContainer,
} from '@/ui/display/markdown/components/LazyMarkdownRendererStyledComponents';
import { MarkdownRenderer } from '@/ui/display/markdown/components/MarkdownRenderer';
import { SkeletonLine } from '@/ui/feedback/skeleton/components/SkeletonLine';
import { Suspense } from 'react';
import { SKELETON_HEIGHT_SIZES } from 'twenty-ui/primitives/feedback';
import { themeCssVariables } from 'twenty-ui/theme';

const MarkdownLoadingSkeleton = () => (
  <StyledSkeletonContainer>
    <SkeletonLine
      borderRadius={themeCssVariables.border.radius.smRound}
      width={200}
      height={SKELETON_HEIGHT_SIZES.s}
    />
  </StyledSkeletonContainer>
);

export const LazyMarkdownRenderer = ({
  text,
  noImage,
}: {
  text: string;
  noImage?: boolean;
}) => (
  <Suspense fallback={<MarkdownLoadingSkeleton />}>
    <StyledMarkdownContainer
      className="markdown-section"
      data-replay-ignore-mutations="true"
    >
      <MarkdownRenderer noImage={noImage}>{text}</MarkdownRenderer>
    </StyledMarkdownContainer>
  </Suspense>
);

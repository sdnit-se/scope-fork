import { PAGE_LAYOUT_TAB_FRAGMENT } from '@/page-layout/graphql/fragments/pageLayoutTabFragment';
import { gql } from '@apollo/client';

export const PAGE_LAYOUT_FRAGMENT = gql`
  ${PAGE_LAYOUT_TAB_FRAGMENT}
  fragment PageLayoutFragment on PageLayout {
    id
    applicationId
    name
    objectMetadataId
    type
    universalIdentifier
    isSystemSideEffect
    isFirstTabPinned
    defaultTabToFocusOnMobileAndSidePanelId
    createdAt
    updatedAt
    tabs {
      ...PageLayoutTabFragment
    }
  }
`;

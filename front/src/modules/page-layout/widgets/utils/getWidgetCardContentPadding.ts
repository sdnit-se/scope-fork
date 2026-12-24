import { type TabPresentation } from '@/page-layout/types/TabPresentation';
import { type WidgetContentPadding } from '@/page-layout/widgets/types/WidgetContentPadding';
import { isFullPageWidget } from '@/page-layout/widgets/utils/isFullPageWidget';
import { type PageLayoutType, WidgetType } from '~/generated-metadata/graphql';

type GetWidgetCardContentPaddingParams = {
  pageLayoutType: PageLayoutType | null;
  presentation: TabPresentation;
  widgetType: WidgetType;
};

export const getWidgetCardContentPadding = ({
  pageLayoutType,
  presentation,
  widgetType,
}: GetWidgetCardContentPaddingParams): WidgetContentPadding =>
  widgetType === WidgetType.FRONT_COMPONENT &&
  isFullPageWidget({ pageLayoutType, presentation })
    ? 'none'
    : 'default';

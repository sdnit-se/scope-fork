import { getWidgetCardContentPadding } from '@/page-layout/widgets/utils/getWidgetCardContentPadding';
import { PageLayoutType, WidgetType } from '~/generated-metadata/graphql';

describe('getWidgetCardContentPadding', () => {
  it('returns no padding for the only app of a standalone page', () => {
    expect(
      getWidgetCardContentPadding({
        pageLayoutType: PageLayoutType.STANDALONE_PAGE,
        presentation: 'solo',
        widgetType: WidgetType.FRONT_COMPONENT,
      }),
    ).toBe('none');
  });

  it('returns default padding for a framed card', () => {
    expect(
      getWidgetCardContentPadding({
        pageLayoutType: PageLayoutType.DASHBOARD,
        presentation: 'stack',
        widgetType: WidgetType.IFRAME,
      }),
    ).toBe('default');
  });
});

import { isUsableLastVisitedView } from '@/views/utils/isUsableLastVisitedView';
import { ViewKey } from '~/types/old';

describe('isUsableLastVisitedView', () => {
  it('should refuse a missing last visited view', () => {
    expect(
      isUsableLastVisitedView({
        lastVisitedView: undefined,
      }),
    ).toBe(false);
  });

  it('should refuse the index view', () => {
    expect(
      isUsableLastVisitedView({
        lastVisitedView: { key: ViewKey.INDEX },
      }),
    ).toBe(false);
  });

  it('should accept a user owned view', () => {
    expect(
      isUsableLastVisitedView({
        lastVisitedView: { key: null },
      }),
    ).toBe(true);
  });
});
